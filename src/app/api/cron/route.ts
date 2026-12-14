import { NextRequest, NextResponse } from 'next/server';

// Scraping all clubs can take several minutes; raise Vercel's default cap.
export const maxDuration = 300;

import { prisma } from '../../../lib/prisma';
import { timingSafeEqualStrings } from '../../../lib/security';
import { processProducts, purgeOldHistory } from '../scrape/productsProcessor';
import { launchScrapper } from '../scrape/scrapperLauncher';

const SCRAPER_TIMEOUT_MS = 60_000;

export async function POST(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return NextResponse.json(
      { error: 'Server misconfiguration: CRON_SECRET not set' },
      { status: 500 },
    );
  }
  const incomingSecret = request.headers.get('x-cron-secret') ?? '';
  if (!incomingSecret || !timingSafeEqualStrings(incomingSecret, cronSecret)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let clubs: Awaited<ReturnType<typeof prisma.club.findMany>>;
  try {
    clubs = await prisma.club.findMany({
      where: { deletedAt: null },
      include: { league: true },
    });
  } catch (e) {
    console.error('Failed to fetch clubs from DB:', e);
    return NextResponse.json({ error: 'Database error: could not load clubs' }, { status: 500 });
  }

  type Result = { club: string; status: 'ok' | 'empty' | 'error'; count?: number; error?: string };

  const BATCH_SIZE = 3;
  const results: Result[] = [];

  let run: Awaited<ReturnType<typeof prisma.scrapeRun.create>>;
  try {
    run = await prisma.scrapeRun.create({ data: {} });
  } catch (e) {
    console.error('Failed to create scrape run record:', e);
    return NextResponse.json(
      { error: 'Database error: could not create scrape run' },
      { status: 500 },
    );
  }

  for (let i = 0; i < clubs.length; i += BATCH_SIZE) {
    const batch = clubs.slice(i, i + BATCH_SIZE);
    const settled = await Promise.allSettled(
      batch.map(async (club): Promise<Result> => {
        const data = await Promise.race([
          (async () => {
            const scrapper = launchScrapper(club.name);
            return scrapper();
          })(),
          new Promise<never>((_, reject) =>
            setTimeout(
              () => reject(new Error(`Timed out after ${SCRAPER_TIMEOUT_MS / 1000}s`)),
              SCRAPER_TIMEOUT_MS,
            ),
          ),
        ]);
        if (data.length === 0) {
          return { club: club.name, status: 'empty', error: 'No products returned' };
        }
        const products = await processProducts(data, club.id);
        return { club: club.name, status: 'ok', count: products.length };
      }),
    );

    for (const [j, s] of settled.entries()) {
      results.push(
        s.status === 'fulfilled'
          ? s.value
          : {
              club: batch[j].name,
              status: 'error',
              error: s.reason instanceof Error ? s.reason.message : String(s.reason),
            },
      );
    }
  }

  try {
    await purgeOldHistory();

    await prisma.scrapeRunResult.createMany({
      data: results.map((r) => ({
        scrapeRunId: run.id,
        clubName: r.club,
        status: r.status,
        count: r.count ?? null,
        error: r.error ?? null,
      })),
    });
    await prisma.scrapeRun.update({
      where: { id: run.id },
      data: { finishedAt: new Date() },
    });
  } catch (e) {
    console.error('Failed to persist scrape results:', e);
  }

  return NextResponse.json({ results });
}
