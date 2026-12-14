/**
 * Semi-automated Argentina shipping detector for Club stores.
 *
 * Usage:
 *   npx tsx scripts/probe-shipping.ts           # Dry run (prints findings without modifying DB)
 *   npx tsx scripts/probe-shipping.ts --apply   # Updates clubs currently marked UNKNOWN
 *   npx tsx scripts/probe-shipping.ts --apply --force  # Re-evaluates all clubs
 */
import 'dotenv/config';
import { prisma } from '../src/lib/prisma';

const APPLY = process.argv.includes('--apply');
const FORCE = process.argv.includes('--force');

const POLICY_PATHS = [
  '/policies/shipping-policy',
  '/pages/shipping',
  '/pages/delivery',
  '/shipping',
  '/delivery',
  '/envios',
  '/faq',
];

const BRAZIL_CPF_ONLY_DOMAINS = [
  'netshoes.com.br',
  'futfanatics.com.br',
  'shoptimao.com.br',
  'loja.cruzeiro.com.br',
  'santosstore.com.br',
  'saopaulomania.com.br',
  'lojainter.com.br',
  'shopvasco.com.br',
  'gremiomania.com.br',
  'palmeirasstore.com',
  'store.botafogo.com.br',
  'loja.flamengo.com.br',
  'loja.fluminense.com.br',
  'loja.atletico.com.br',
  'loja.athletico.com.br',
];

const POSITIVE_REGEX =
  /\b(?:argentina|south\s+america|latin\s+america|worldwide\s+(?:shipping|delivery)|ship(?:s|ping)?\s+worldwide|deliver(?:s|y)?\s+worldwide|rest\s+of\s+(?:the\s+)?world|international\s+(?:shipping|delivery|orders))\b/i;

const NEGATIVE_REGEX =
  /\b(?:only\s+ship\s+within|domestic\s+shipping\s+only|do\s+not\s+ship\s+internationally|no\s+enviamos\s+al\s+exterior|apenas\s+para\s+o\s+brasil|somente\s+brasil|uk\s+only|eu\s+only)\b/i;

interface ProbeOutcome {
  status: 'YES' | 'NO' | 'UNKNOWN';
  note: string | null;
  reason: string;
}

async function fetchText(url: string): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; ClubsScrapper/1.0)',
        Accept: 'text/html,application/xhtml+xml',
      },
      redirect: 'follow',
    });
    if (!res.ok) return null;
    const html = await res.text();
    return html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ');
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function probeClub(club: {
  name: string;
  officialStoreUrl: string;
  league: { name: string };
}): Promise<ProbeOutcome> {
  if (club.league.name === 'Primera División') {
    return { status: 'YES', note: 'Envío local AR', reason: 'Argentine league' };
  }

  const rawUrl = club.officialStoreUrl?.trim();
  if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
    return { status: 'UNKNOWN', note: null, reason: 'No store URL' };
  }

  let origin: string;
  let hostname: string;
  try {
    const parsed = new URL(rawUrl);
    origin = parsed.origin;
    hostname = parsed.hostname.toLowerCase();
  } catch {
    return { status: 'UNKNOWN', note: null, reason: 'Invalid store URL' };
  }

  if (BRAZIL_CPF_ONLY_DOMAINS.some((d) => hostname === d || hostname.endsWith(`.${d}`))) {
    return { status: 'NO', note: 'Solo Brasil (requiere CPF)', reason: 'Known BR domestic store' };
  }

  for (const path of POLICY_PATHS) {
    const text = await fetchText(`${origin}${path}`);
    if (!text || text.length < 150) continue;

    if (NEGATIVE_REGEX.test(text)) {
      return { status: 'NO', note: 'Solo envío local/regional', reason: `Negative match at ${path}` };
    }
    const pos = text.match(POSITIVE_REGEX);
    if (pos) {
      const mentionsArgentina = /argentina/i.test(text);
      return {
        status: 'YES',
        note: mentionsArgentina ? 'Envío internacional (incl. AR)' : 'Envío internacional',
        reason: `Matched "${pos[0]}" at ${path}`,
      };
    }
  }

  return { status: 'UNKNOWN', note: null, reason: 'No clear shipping policy found' };
}

async function main() {
  const clubs = await prisma.club.findMany({
    where: {
      deletedAt: null,
      ...(FORCE ? {} : { shipsToArgentina: 'UNKNOWN' }),
    },
    include: { league: true },
    orderBy: [{ league: { name: 'asc' } }, { name: 'asc' }],
  });

  console.log(
    `[probe-shipping] Checking ${clubs.length} clubs (${APPLY ? 'APPLY' : 'DRY RUN'})...`,
  );

  let yes = 0;
  let no = 0;
  let unknown = 0;

  const CONCURRENCY = 6;
  let idx = 0;

  async function worker() {
    while (idx < clubs.length) {
      const club = clubs[idx++];
      const outcome = await probeClub(club);
      if (outcome.status === 'YES') yes++;
      else if (outcome.status === 'NO') no++;
      else unknown++;

      const icon = outcome.status === 'YES' ? '✓' : outcome.status === 'NO' ? '✗' : '?';
      console.log(
        `  ${icon} [${club.league.name}] ${club.name} -> ${outcome.status} (${outcome.reason})`,
      );

      if (APPLY && outcome.status !== 'UNKNOWN') {
        await prisma.club.update({
          where: { id: club.id },
          data: {
            shipsToArgentina: outcome.status,
            shippingNote: outcome.note,
          },
        });
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  console.log(
    `\n[probe-shipping] Done — YES: ${yes} | NO: ${no} | UNKNOWN: ${unknown}${APPLY ? ' (DB updated)' : ' (dry run — pass --apply to save)'}`,
  );
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
