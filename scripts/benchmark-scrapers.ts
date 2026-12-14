/**
 * Fast, DB-free benchmark to compare scraper availability across environments
 * (e.g. local Mac vs Hetzner EU vs Hetzner US) without touching Neon.
 *
 * Usage:
 *   # Run all non-stub scrapers (HTTP concurrency 8, browser concurrency 2)
 *   npx tsx scripts/benchmark-scrapers.ts --label mac-local --out /tmp/bench-mac.json
 *
 *   # Also test representative WAF / geo-blocked stub stores with Playwright
 *   npx tsx scripts/benchmark-scrapers.ts --label hetzner-eu --probe-waf --out /tmp/bench-hetzner.json
 *
 *   # Filter by type or league
 *   npx tsx scripts/benchmark-scrapers.ts --only browser
 *   npx tsx scripts/benchmark-scrapers.ts --league LaLiga
 *
 *   # Compare two benchmark reports
 *   npx tsx scripts/benchmark-scrapers.ts --compare /tmp/bench-mac.json /tmp/bench-hetzner.json
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { SCRAPERS } from '../src/app/api/scrappers/registry';
import {
  closeSharedBrowser,
  initSharedBrowser,
  launchBrowser,
  createStealthContext,
} from '../src/app/api/scrappers/shared/core/browserClient';
import type { Product } from '../src/types/Product';

type ScraperKind = 'http' | 'playwright' | 'puppeteer' | 'stub';
type RunStatus = 'ok' | 'empty' | 'error' | 'timeout';

interface ScraperMeta {
  club: string;
  league: string;
  file: string;
  kind: ScraperKind;
}

interface ScraperResult {
  club: string;
  league: string;
  kind: ScraperKind;
  status: RunStatus;
  count: number;
  elapsedMs: number;
  error?: string;
}

interface WafProbeResult {
  name: string;
  url: string;
  category: string;
  httpStatus: number | null;
  title: string;
  blocked: boolean;
  reason?: string;
  elapsedMs: number;
}

interface BenchmarkReport {
  label: string;
  createdAt: string;
  host: {
    platform: string;
    arch: string;
    node: string;
    cpus: number;
  };
  config: {
    only: string;
    httpConcurrency: number;
    browserConcurrency: number;
    timeoutSec: number;
    stubsSkipped: number;
  };
  durationMs: number;
  summary: {
    total: number;
    ok: number;
    empty: number;
    error: number;
    timeout: number;
    totalProducts: number;
  };
  results: ScraperResult[];
  wafProbes?: WafProbeResult[];
}

const WAF_PROBE_TARGETS = [
  {
    name: 'PSG (Fanatics / Akamai)',
    url: 'https://shop.psg.fr/en/',
    category: 'Akamai / Fanatics',
  },
  {
    name: 'Inter Miami (MLS Store / Fanatics)',
    url: 'https://www.mlsstore.com/en/inter-miami-cf/t-10035785+z-9089242-2593731317',
    category: 'Akamai / Fanatics',
  },
  {
    name: 'Charlton Athletic (Cloudflare)',
    url: 'https://clubshop.cafc.co.uk/',
    category: 'Cloudflare',
  },
  {
    name: 'Leeds United (Akamai)',
    url: 'https://shop.leedsunited.com/',
    category: 'Akamai',
  },
  {
    name: 'Bahia (Geo-block Brasil)',
    url: 'https://loja.esporteclubebahia.com.br/',
    category: 'Geo-block BR',
  },
];

// ---------------------------------------------------------------------------
// Registry metadata discovery (maps club name -> league, file, kind)
// ---------------------------------------------------------------------------

function loadRegistryMeta(): Map<string, ScraperMeta> {
  const scrappersDir = path.resolve(process.cwd(), 'src/app/api/scrappers');
  const registryPath = path.join(scrappersDir, 'registry.ts');
  const content = fs.readFileSync(registryPath, 'utf8');

  const importToRel = new Map<string, string>();
  const importRegex = /^import\s+([^\s]+)\s+from\s+['"]\.\/([^'"]+)['"];/gm;
  let match: RegExpExecArray | null;
  while ((match = importRegex.exec(content)) !== null) {
    importToRel.set(match[1], `${match[2]}.ts`);
  }

  const metaByClub = new Map<string, ScraperMeta>();
  const entryRegex = /^\s*(?:'([^']+)'|"([^"]+)"|([^\s:'"]+))\s*:\s*([^\s,]+),/gm;
  const mapStart = content.indexOf('export const SCRAPERS');
  const mapSection = mapStart >= 0 ? content.slice(mapStart) : content;

  while ((match = entryRegex.exec(mapSection)) !== null) {
    const club = match[1] ?? match[2] ?? match[3];
    const fnName = match[4];
    const rel = importToRel.get(fnName);
    if (!rel) continue;

    const league = rel.split('/')[0] ?? 'Unknown';
    const fullPath = path.join(scrappersDir, rel);
    const kind = classifyScraperFile(fullPath);

    metaByClub.set(club, { club, league, file: rel, kind });
  }

  return metaByClub;
}

function classifyScraperFile(filePath: string): ScraperKind {
  if (!fs.existsSync(filePath)) return 'http';
  const code = fs.readFileSync(filePath, 'utf8');
  if (
    /playwright|browserClient|withBrowserPage|withNavigatedPage|mode:\s*['"]browser['"]/.test(code)
  ) {
    return 'playwright';
  }
  if (/puppeteer/.test(code)) return 'puppeteer';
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
// Single scraper execution with timeout
// ---------------------------------------------------------------------------

async function executeScraper(meta: ScraperMeta, timeoutMs: number): Promise<ScraperResult> {
  const fn = SCRAPERS[meta.club];
  const start = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const products = await Promise.race<Product[]>([
      fn(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error(`TIMEOUT after ${Math.round(timeoutMs / 1000)}s`)),
          timeoutMs,
        );
      }),
    ]);

    const elapsedMs = Date.now() - start;
    const valid = Array.isArray(products)
      ? products.filter((p) => p && typeof p.name === 'string' && typeof p.price === 'number' && p.price > 0)
      : [];

    if (valid.length === 0) {
      return {
        club: meta.club,
        league: meta.league,
        kind: meta.kind,
        status: 'empty',
        count: 0,
        elapsedMs,
      };
    }

    return {
      club: meta.club,
      league: meta.league,
      kind: meta.kind,
      status: 'ok',
      count: valid.length,
      elapsedMs,
    };
  } catch (err) {
    const elapsedMs = Date.now() - start;
    const message = err instanceof Error ? err.message : String(err);
    const isTimeout = message.startsWith('TIMEOUT after');
    return {
      club: meta.club,
      league: meta.league,
      kind: meta.kind,
      status: isTimeout ? 'timeout' : 'error',
      count: 0,
      elapsedMs,
      error: message.slice(0, 200),
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// Optional WAF / geo-block probe using Playwright
// ---------------------------------------------------------------------------

async function runWafProbes(): Promise<WafProbeResult[]> {
  console.log('\n=== Probing representative WAF / geo-blocked stub stores (Playwright) ===');
  const results: WafProbeResult[] = [];
  let browser: Awaited<ReturnType<typeof launchBrowser>> | null = null;

  try {
    browser = await launchBrowser(true);
    for (const target of WAF_PROBE_TARGETS) {
      const start = Date.now();
      const context = await createStealthContext(browser);
      try {
        const page = await context.newPage();
        const res = await page.goto(target.url, { waitUntil: 'domcontentloaded', timeout: 25_000 });
        await page.waitForTimeout(2500);
        const status = res?.status() ?? null;
        const title = (await page.title()).trim();
        const bodyText = await page.evaluate(() => document.body?.innerText?.slice(0, 600) ?? '');
        const combined = `${title} ${bodyText}`.toLowerCase();

        let blocked = false;
        let reason: string | undefined;

        if (status !== null && status >= 400) {
          blocked = true;
          reason = `HTTP ${status}`;
        } else if (
          /access denied|just a moment|attention required|verify you are human|bot protection|enable cookies|forbidden|pardon our interruption/.test(
            combined,
          )
        ) {
          blocked = true;
          reason = `Challenge/WAF detected ("${title.slice(0, 60)}")`;
        }

        const probe: WafProbeResult = {
          name: target.name,
          url: target.url,
          category: target.category,
          httpStatus: status,
          title: title.slice(0, 80),
          blocked,
          reason,
          elapsedMs: Date.now() - start,
        };
        results.push(probe);
        const icon = blocked ? '✗ BLOCKED' : '✓ REACHABLE';
        console.log(
          `  ${icon}  ${target.name} — HTTP ${status ?? '?'} — "${probe.title}" (${(probe.elapsedMs / 1000).toFixed(1)}s)${reason ? ` [${reason}]` : ''}`,
        );
      } catch (err) {
        const message = err instanceof Error ? err.message.split('\n')[0] : String(err);
        const probe: WafProbeResult = {
          name: target.name,
          url: target.url,
          category: target.category,
          httpStatus: null,
          title: '',
          blocked: true,
          reason: message.slice(0, 150),
          elapsedMs: Date.now() - start,
        };
        results.push(probe);
        console.log(`  ✗ ERROR    ${target.name} — ${probe.reason}`);
      } finally {
        await context.close();
      }
    }
  } finally {
    if (browser) await browser.close();
  }

  return results;
}

// ---------------------------------------------------------------------------
// Reporting & comparison
// ---------------------------------------------------------------------------

function printSummary(report: BenchmarkReport) {
  console.log(`\n=== Summary [${report.label}] (${(report.durationMs / 1000).toFixed(1)}s) ===`);
  console.log(
    `  OK: ${report.summary.ok}/${report.summary.total}  |  Empty: ${report.summary.empty}  |  Error: ${report.summary.error}  |  Timeout: ${report.summary.timeout}  |  Products: ${report.summary.totalProducts}`,
  );
  if (report.config.stubsSkipped > 0) {
    console.log(`  Stubs skipped: ${report.config.stubsSkipped}`);
  }

  // Breakdown by kind
  const byKind = new Map<ScraperKind, { ok: number; empty: number; fail: number; total: number }>();
  for (const r of report.results) {
    const cur = byKind.get(r.kind) ?? { ok: 0, empty: 0, fail: 0, total: 0 };
    cur.total++;
    if (r.status === 'ok') cur.ok++;
    else if (r.status === 'empty') cur.empty++;
    else cur.fail++;
    byKind.set(r.kind, cur);
  }
  console.log('\nBy scraper type:');
  for (const [kind, s] of byKind.entries()) {
    console.log(
      `  ${kind.padEnd(11)} ok=${String(s.ok).padStart(3)}/${String(s.total).padEnd(3)}  empty=${String(s.empty).padStart(3)}  err/to=${String(s.fail).padStart(3)}`,
    );
  }

  // Breakdown by league
  const byLeague = new Map<string, { ok: number; empty: number; fail: number; total: number }>();
  for (const r of report.results) {
    const cur = byLeague.get(r.league) ?? { ok: 0, empty: 0, fail: 0, total: 0 };
    cur.total++;
    if (r.status === 'ok') cur.ok++;
    else if (r.status === 'empty') cur.empty++;
    else cur.fail++;
    byLeague.set(r.league, cur);
  }
  console.log('\nBy league:');
  for (const [league, s] of [...byLeague.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    console.log(
      `  ${league.padEnd(18)} ok=${String(s.ok).padStart(2)}/${String(s.total).padEnd(2)}  empty=${String(s.empty).padStart(2)}  err/to=${String(s.fail).padStart(2)}`,
    );
  }

  const failures = report.results.filter((r) => r.status !== 'ok');
  if (failures.length > 0) {
    console.log(`\nNon-OK scrapers (${failures.length}):`);
    for (const r of failures) {
      const detail = r.error ? ` — ${r.error}` : '';
      console.log(`  [${r.status.toUpperCase().padEnd(7)}] [${r.kind}] ${r.league} / ${r.club}${detail}`);
    }
  }
}

function compareReports(pathA: string, pathB: string) {
  const a = JSON.parse(fs.readFileSync(pathA, 'utf8')) as BenchmarkReport;
  const b = JSON.parse(fs.readFileSync(pathB, 'utf8')) as BenchmarkReport;

  console.log(`\n=== Comparison: "${a.label}" vs "${b.label}" ===`);
  console.log(
    `  ${a.label.padEnd(20)} OK: ${a.summary.ok}/${a.summary.total}  Empty: ${a.summary.empty}  Err/TO: ${a.summary.error + a.summary.timeout}  Products: ${a.summary.totalProducts}  (${(a.durationMs / 1000).toFixed(1)}s)`,
  );
  console.log(
    `  ${b.label.padEnd(20)} OK: ${b.summary.ok}/${b.summary.total}  Empty: ${b.summary.empty}  Err/TO: ${b.summary.error + b.summary.timeout}  Products: ${b.summary.totalProducts}  (${(b.durationMs / 1000).toFixed(1)}s)`,
  );

  const mapA = new Map(a.results.map((r) => [r.club, r]));
  const mapB = new Map(b.results.map((r) => [r.club, r]));
  const allClubs = new Set([...mapA.keys(), ...mapB.keys()]);

  const gained: Array<{ club: string; a: ScraperResult; b: ScraperResult }> = [];
  const lost: Array<{ club: string; a: ScraperResult; b: ScraperResult }> = [];

  for (const club of allClubs) {
    const ra = mapA.get(club);
    const rb = mapB.get(club);
    if (!ra || !rb) continue;
    if (ra.status !== 'ok' && rb.status === 'ok') gained.push({ club, a: ra, b: rb });
    if (ra.status === 'ok' && rb.status !== 'ok') lost.push({ club, a: ra, b: rb });
  }

  console.log(`\n+ Gained in "${b.label}" (${gained.length}):`);
  for (const g of gained) {
    console.log(
      `  ✓ [${g.b.kind}] ${g.b.league} / ${g.club}: ${g.a.status} -> ok (${g.b.count} products)`,
    );
  }

  console.log(`\n- Lost in "${b.label}" (${lost.length}):`);
  for (const l of lost) {
    console.log(
      `  ✗ [${l.b.kind}] ${l.b.league} / ${l.club}: ok (${l.a.count}) -> ${l.b.status}${l.b.error ? ` (${l.b.error})` : ''}`,
    );
  }

  if (a.wafProbes?.length || b.wafProbes?.length) {
    console.log('\nWAF Probe comparison:');
    const wb = new Map((b.wafProbes ?? []).map((p) => [p.name, p]));
    for (const pa of a.wafProbes ?? []) {
      const pb = wb.get(pa.name);
      console.log(
        `  ${pa.name}: ${a.label}=${pa.blocked ? 'BLOCKED' : 'OK'} | ${b.label}=${pb ? (pb.blocked ? 'BLOCKED' : 'OK') : 'N/A'}`,
      );
    }
  }
}

// ---------------------------------------------------------------------------
// CLI arg parsing & main
// ---------------------------------------------------------------------------

function getArg(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx === -1) return undefined;
  return args[idx + 1];
}

async function main() {
  const args = process.argv.slice(2);

  const compareIdx = args.indexOf('--compare');
  if (compareIdx !== -1) {
    const fileA = args[compareIdx + 1];
    const fileB = args[compareIdx + 2];
    if (!fileA || !fileB) {
      console.error('Usage: --compare <reportA.json> <reportB.json>');
      process.exit(1);
    }
    compareReports(fileA, fileB);
    process.exit(0);
  }

  const label = getArg(args, '--label') ?? `${os.platform()}-${os.arch()}`;
  const outPath = getArg(args, '--out');
  const only = (getArg(args, '--only') ?? 'all').toLowerCase();
  const leagueFilter = getArg(args, '--league')?.toLowerCase();
  const clubFilter = getArg(args, '--club')?.toLowerCase();
  const includeStubs = args.includes('--include-stubs');
  const probeWaf = args.includes('--probe-waf');
  const httpConcurrency = Number.parseInt(getArg(args, '--http-concurrency') ?? '8', 10);
  const browserConcurrency = Number.parseInt(getArg(args, '--browser-concurrency') ?? '2', 10);
  const timeoutSec = Number.parseInt(getArg(args, '--timeout') ?? '60', 10);
  const timeoutMs = timeoutSec * 1000;

  const metaMap = loadRegistryMeta();
  const allMetas: ScraperMeta[] = Object.keys(SCRAPERS).map(
    (club) => metaMap.get(club) ?? { club, league: 'Unknown', file: '', kind: 'http' },
  );

  let stubsSkipped = 0;
  const selected = allMetas.filter((m) => {
    if (!includeStubs && m.kind === 'stub') {
      stubsSkipped++;
      return false;
    }
    if (only === 'http' && m.kind !== 'http') return false;
    if (only === 'browser' && m.kind !== 'playwright' && m.kind !== 'puppeteer') return false;
    if (only === 'playwright' && m.kind !== 'playwright') return false;
    if (only === 'puppeteer' && m.kind !== 'puppeteer') return false;
    if (leagueFilter && !m.league.toLowerCase().includes(leagueFilter)) return false;
    if (clubFilter && !m.club.toLowerCase().includes(clubFilter)) return false;
    return true;
  });

  const httpJobs = selected.filter((m) => m.kind === 'http' || m.kind === 'stub');
  const browserJobs = selected.filter((m) => m.kind === 'playwright' || m.kind === 'puppeteer');

  console.log(`=== Benchmark [${label}] ===`);
  console.log(
    `Selected: ${selected.length} scrapers (${httpJobs.length} HTTP, ${browserJobs.length} browser; ${stubsSkipped} stubs skipped)`,
  );
  console.log(
    `Concurrency: HTTP=${httpConcurrency}, Browser=${browserConcurrency}, Timeout=${timeoutSec}s\n`,
  );

  const totalStart = Date.now();
  let completed = 0;

  const logResult = (r: ScraperResult) => {
    completed++;
    const icon = r.status === 'ok' ? '✓' : r.status === 'empty' ? '⊘' : '✗';
    const info =
      r.status === 'ok'
        ? `${r.count} products`
        : r.error
          ? `${r.status}: ${r.error}`
          : r.status;
    console.log(
      `[${String(completed).padStart(3)}/${selected.length}] ${icon} [${r.kind.padEnd(10)}] ${r.league} / ${r.club} — ${info} (${(r.elapsedMs / 1000).toFixed(1)}s)`,
    );
  };

  const httpResults = await runPool(httpJobs, httpConcurrency, async (m) => {
    const r = await executeScraper(m, timeoutMs);
    logResult(r);
    return r;
  });

  let browserResults: ScraperResult[] = [];
  if (browserJobs.length > 0) {
    await initSharedBrowser();
    try {
      browserResults = await runPool(browserJobs, browserConcurrency, async (m) => {
        const r = await executeScraper(m, timeoutMs);
        logResult(r);
        return r;
      });
    } finally {
      await closeSharedBrowser();
    }
  }

  const results = [...httpResults, ...browserResults];
  const wafProbes = probeWaf ? await runWafProbes() : undefined;
  const durationMs = Date.now() - totalStart;

  const report: BenchmarkReport = {
    label,
    createdAt: new Date().toISOString(),
    host: {
      platform: os.platform(),
      arch: os.arch(),
      node: process.version,
      cpus: os.cpus().length,
    },
    config: {
      only,
      httpConcurrency,
      browserConcurrency,
      timeoutSec,
      stubsSkipped,
    },
    durationMs,
    summary: {
      total: results.length,
      ok: results.filter((r) => r.status === 'ok').length,
      empty: results.filter((r) => r.status === 'empty').length,
      error: results.filter((r) => r.status === 'error').length,
      timeout: results.filter((r) => r.status === 'timeout').length,
      totalProducts: results.reduce((acc, r) => acc + r.count, 0),
    },
    results,
    ...(wafProbes ? { wafProbes } : {}),
  };

  printSummary(report);

  if (outPath) {
    fs.writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf8');
    console.log(`\nReport saved to: ${outPath}`);
  }

  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
