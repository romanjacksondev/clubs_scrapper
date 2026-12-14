/**
 * Production daily scraper worker for Hetzner VPS / Docker.
 *
 * Features:
 * - Zero HTTP timeout limits (runs as a standalone Node/TSX job outside Next.js)
 * - Separated queues: HTTP scrapers (high concurrency) then Playwright scrapers (low concurrency, shared Browser)
 * - Automatic stub skipping so dead/unimplemented clubs don't waste time or pollute metrics
 * - Duplicate-run guard via ScrapeRun table (+ pair with `flock` on the host cron)
 * - Incremental persistence of ScrapeRunResult per club (crash-safe)
 * - Guaranteed Browser + Prisma cleanup and optional SCRAPE_WEBHOOK_URL summary notification
 *
 * Usage:
 *   npm run scrape:daily
 *   npx tsx scripts/run-scrape.ts --dry-run --club "Liverpool"
 *   npx tsx scripts/run-scrape.ts --http-concurrency 8 --browser-concurrency 1
 */

import 'dotenv/config';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { processProducts, purgeOldHistory } from '../src/app/api/scrape/productsProcessor';
import { SCRAPERS } from '../src/app/api/scrappers/registry';
import { closeSharedBrowser, initSharedBrowser } from '../src/app/api/scrappers/shared/core/browserClient';
import { prisma } from '../src/lib/prisma';
import type { Product } from '../src/types/Product';

type ScraperKind = 'http' | 'browser' | 'stub';

interface ClubJob {
  clubId: number;
  clubName: string;
  leagueName: string;
  kind: ScraperKind;
}

interface ClubOutcome {
  club: string;
  status: 'ok' | 'empty' | 'error';
  count?: number;
  error?: string;
  elapsedMs: number;
}

const STALE_RUN_MINUTES = 30;

// ---------------------------------------------------------------------------
// Registry introspection (detects browser vs http vs stub without duplicating metadata)
// ---------------------------------------------------------------------------

function loadScraperKinds(): Map<string, ScraperKind> {
  const scrappersDir = path.resolve(process.cwd(), 'src/app/api/scrappers');
  const registryPath = path.join(scrappersDir, 'registry.ts');
  const content = fs.readFileSync(registryPath, 'utf8');

  const importToRel = new Map<string, string>();
  const importRegex = /^import\s+([^\s]+)\s+from\s+['"]\.\/([^'"]+)['"];/gm;
  let match: RegExpExecArray | null;
  while ((match = importRegex.exec(content)) !== null) {
    importToRel.set(match[1], `${match[2]}.ts`);
  }

  const kinds = new Map<string, ScraperKind>();
  const mapStart = content.indexOf('export const SCRAPERS');
  const mapSection = mapStart >= 0 ? content.slice(mapStart) : content;
  const entryRegex = /^\s*(?:'([^']+)'|"([^"]+)"|([^\s:'"]+))\s*:\s*([^\s,]+),/gm;

  while ((match = entryRegex.exec(mapSection)) !== null) {
    const club = match[1] ?? match[2] ?? match[3];
    const fnName = match[4];
    const rel = importToRel.get(fnName);
    if (!rel) continue;

    const filePath = path.join(scrappersDir, rel);
    kinds.set(club, classifyFile(filePath));
  }

  return kinds;
}

function classifyFile(filePath: string): ScraperKind {
  if (!fs.existsSync(filePath)) return 'http';
  const code = fs.readFileSync(filePath, 'utf8');
  if (
    /playwright|browserClient|withBrowserPage|withNavigatedPage|mode:\s*['"]browser['"]/.test(code)
  ) {
    return 'browser';
  }
  const hasNetworkOrHelper =
    /fetch\(|fetchWithRetry|fetchJson|fetchHtml|cheerio|scrapeJonasShop|scrapeVtex|scrapeMgrsportClub|scrapeFenicio|scrapeShopify|scrapeWooCommerce|scrapeNetshoes|scrapeCatalog|https?\.get|axios/.test(
      code,
    );
  if (!hasNetworkOrHelper && /return \[\]/.test(code)) return 'stub';
  return 'http';
}

// ---------------------------------------------------------------------------
// Concurrency pool
// ---------------------------------------------------------------------------

async function runPool<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIndex = 0;

  async function next(): Promise<void> {
    while (nextIndex < items.length) {
      const idx = nextIndex++;
      results[idx] = await worker(items[idx]);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => next());
  await Promise.all(workers);
  return results;
}

// ---------------------------------------------------------------------------
// Single club runner with timeout + incremental DB save
// ---------------------------------------------------------------------------

async function runClubJob(
  job: ClubJob,
  timeoutMs: number,
  dryRun: boolean,
  scrapeRunId: number | null,
): Promise<ClubOutcome> {
  const scraper = SCRAPERS[job.clubName];
  if (!scraper) {
    return {
      club: job.clubName,
      status: 'error',
      error: `No scraper registered for ${job.clubName}`,
      elapsedMs: 0,
    };
  }

  const start = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let outcome: ClubOutcome;

  try {
    const data = await Promise.race<Product[]>([
      scraper(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error(`Timed out after ${Math.round(timeoutMs / 1000)}s`)),
          timeoutMs,
        );
      }),
    ]);

    const elapsedMs = Date.now() - start;
    if (!Array.isArray(data) || data.length === 0) {
      outcome = {
        club: job.clubName,
        status: 'empty',
        error: 'No products returned',
        elapsedMs,
      };
    } else if (dryRun) {
      outcome = { club: job.clubName, status: 'ok', count: data.length, elapsedMs };
    } else {
      const saved = await processProducts(data, job.clubId);
      outcome = { club: job.clubName, status: 'ok', count: saved.length, elapsedMs };
    }
  } catch (err) {
    outcome = {
      club: job.clubName,
      status: 'error',
      error: (err instanceof Error ? err.message : String(err)).slice(0, 300),
      elapsedMs: Date.now() - start,
    };
  } finally {
    if (timer) clearTimeout(timer);
  }

  if (!dryRun && scrapeRunId !== null) {
    try {
      await prisma.scrapeRunResult.create({
        data: {
          scrapeRunId,
          clubName: outcome.club,
          status: outcome.status,
          count: outcome.count ?? null,
          error: outcome.error ?? null,
        },
      });
    } catch (e) {
      console.error(`[run-scrape] Failed to save ScrapeRunResult for ${outcome.club}:`, e);
    }
  }

  return outcome;
}

// ---------------------------------------------------------------------------
// Optional webhook notification (Discord / Slack / Healthchecks.io)
// ---------------------------------------------------------------------------

async function sendWebhook(message: string): Promise<void> {
  const webhookUrl = process.env.SCRAPE_WEBHOOK_URL?.trim();
  if (!webhookUrl) return;

  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: message, text: message }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (err) {
    console.error('[run-scrape] Failed to send webhook notification:', err);
  }
}

// ---------------------------------------------------------------------------
// CLI entrypoint
// ---------------------------------------------------------------------------

function getArg(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  return idx === -1 ? undefined : args[idx + 1];
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const force = args.includes('--force');
  const clubFilter = getArg(args, '--club')?.toLowerCase();
  const leagueFilter = getArg(args, '--league')?.toLowerCase();
  const httpConcurrency = Number.parseInt(getArg(args, '--http-concurrency') ?? '8', 10);
  const defaultBrowserConcurrency = os.cpus().length <= 2 ? 1 : 2;
  const browserConcurrency = Number.parseInt(
    getArg(args, '--browser-concurrency') ?? String(defaultBrowserConcurrency),
    10,
  );
  const timeoutSec = Number.parseInt(getArg(args, '--timeout') ?? '60', 10);
  const timeoutMs = timeoutSec * 1000;

  const kinds = loadScraperKinds();
  let jobs: ClubJob[] = [];
  let scrapeRunId: number | null = null;
  const startedAt = Date.now();

  try {
    if (!dryRun) {
      // Guard against duplicate overlapping runs (works cleanly with Neon pooler)
      const staleCutoff = new Date(Date.now() - STALE_RUN_MINUTES * 60 * 1000);
      const activeRun = await prisma.scrapeRun.findFirst({
        where: { finishedAt: null, startedAt: { gt: staleCutoff } },
        orderBy: { startedAt: 'desc' },
      });

      if (activeRun && !force) {
        console.log(
          `[run-scrape] Skipping: ScrapeRun #${activeRun.id} is already in progress (started ${activeRun.startedAt.toISOString()}). Pass --force to override.`,
        );
        return;
      }

      // Close out any stale unfinished runs left by an earlier crash
      await prisma.scrapeRun.updateMany({
        where: { finishedAt: null, startedAt: { lte: staleCutoff } },
        data: { finishedAt: new Date() },
      });

      const dbClubs = await prisma.club.findMany({
        where: { deletedAt: null },
        include: { league: true },
        orderBy: { id: 'asc' },
      });

      for (const c of dbClubs) {
        const kind = kinds.get(c.name) ?? 'stub';
        if (kind === 'stub') continue;
        jobs.push({
          clubId: c.id,
          clubName: c.name,
          leagueName: c.league.name,
          kind,
        });
      }
    } else {
      let fakeId = 1;
      for (const clubName of Object.keys(SCRAPERS)) {
        const kind = kinds.get(clubName) ?? 'stub';
        if (kind === 'stub') continue;
        jobs.push({ clubId: fakeId++, clubName, leagueName: 'registry', kind });
      }
    }

    if (leagueFilter) {
      jobs = jobs.filter((j) => j.leagueName.toLowerCase().includes(leagueFilter));
    }
    if (clubFilter) {
      jobs = jobs.filter((j) => j.clubName.toLowerCase().includes(clubFilter));
    }

    const httpJobs = jobs.filter((j) => j.kind === 'http');
    const browserJobs = jobs.filter((j) => j.kind === 'browser');

    console.log(
      `[run-scrape] Starting${dryRun ? ' (DRY RUN)' : ''}: ${jobs.length} clubs (${httpJobs.length} HTTP @ ${httpConcurrency}, ${browserJobs.length} browser @ ${browserConcurrency}, timeout ${timeoutSec}s)`,
    );

    if (!dryRun) {
      const run = await prisma.scrapeRun.create({ data: {} });
      scrapeRunId = run.id;
      console.log(`[run-scrape] Created ScrapeRun #${scrapeRunId}`);
    }

    let done = 0;
    const logOutcome = (o: ClubOutcome) => {
      done++;
      const icon = o.status === 'ok' ? '✓' : o.status === 'empty' ? '⊘' : '✗';
      const detail = o.status === 'ok' ? `${o.count} products` : (o.error ?? o.status);
      console.log(
        `[${String(done).padStart(3)}/${jobs.length}] ${icon} ${o.club} — ${detail} (${(o.elapsedMs / 1000).toFixed(1)}s)`,
      );
    };

    const httpOutcomes = await runPool(httpJobs, httpConcurrency, async (job) => {
      const o = await runClubJob(job, timeoutMs, dryRun, scrapeRunId);
      logOutcome(o);
      return o;
    });

    let browserOutcomes: ClubOutcome[] = [];
    if (browserJobs.length > 0) {
      await initSharedBrowser();
      try {
        browserOutcomes = await runPool(browserJobs, browserConcurrency, async (job) => {
          const o = await runClubJob(job, timeoutMs, dryRun, scrapeRunId);
          logOutcome(o);
          return o;
        });
      } finally {
        await closeSharedBrowser();
      }
    }

    const allOutcomes = [...httpOutcomes, ...browserOutcomes];
    const okCount = allOutcomes.filter((o) => o.status === 'ok').length;
    const emptyCount = allOutcomes.filter((o) => o.status === 'empty').length;
    const errCount = allOutcomes.filter((o) => o.status === 'error').length;
    const totalProducts = allOutcomes.reduce((sum, o) => sum + (o.count ?? 0), 0);
    const totalSec = ((Date.now() - startedAt) / 1000).toFixed(1);

    if (!dryRun) {
      await purgeOldHistory();
    }

    const summary = `[clubs_scrapper] Daily scrape finished in ${totalSec}s — OK: ${okCount}/${allOutcomes.length} | Empty: ${emptyCount} | Error: ${errCount} | Products: ${totalProducts}`;
    console.log(`\n${summary}`);

    if (!dryRun) {
      await sendWebhook(summary);
    }
  } finally {
    await closeSharedBrowser();
    if (!dryRun && scrapeRunId !== null) {
      await prisma.scrapeRun
        .update({
          where: { id: scrapeRunId },
          data: { finishedAt: new Date() },
        })
        .catch((err) => console.error('[run-scrape] Failed to set finishedAt:', err));
    }
    await prisma.$disconnect().catch(() => {});
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[run-scrape] Fatal error:', err);
    process.exit(1);
  });
