import { getExchangeRates } from './exchangeRates';
import { prisma } from './prisma';

const DEFAULT_DISCOUNT_THRESHOLD = 0.3;
export const DEFAULT_MAX_AGE_DAYS = 7;
const MAX_PLAUSIBLE_DISCOUNT = 0.95;
const MIN_PLAUSIBLE_USD = 3;

const SHIRT_KEYWORDS = ['shirt', 'jersey', 'maillot', 'trikot', 'camiseta', 'maglia', 'camisa'];

const WOMEN_KEYWORDS = [
  'women',
  "women's",
  'woman',
  'ladies',
  'lady',
  'female',
  'girl',
  'dames',
  'dame',
  'mujer',
  'señora',
  'donna',
  'femminile',
  'femme',
  'féminin',
  'damen',
  'frau',
  'senhora',
];

const YOUTH_KEYWORDS = [
  'kids',
  'kid',
  'youth',
  'junior',
  'child',
  'children',
  'baby',
  'mini',
  'toddler',
  'boys',
  'girls',
  'kinderen',
  'kinder',
  'jongens',
  'meisjes',
  'niño',
  'niños',
  'niña',
  'infantil',
  'bambini',
  'bambino',
  'ragazzo',
  'enfant',
  'enfants',
  'criança',
];

export interface DiscountedProduct {
  id: number;
  name: string;
  currentPrice: number;
  previousPrice: number;
  discountPercent: number;
  currency: string;
  productUrl: string;
  imageUrl: string | null;
  clubName: string;
  leagueName: string;
  currentPriceUsd: number | null;
  previousPriceUsd: number | null;
  discountFoundAt: string;
}

function buildKeywordRegex(keywords: string[]): RegExp {
  const escaped = keywords.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(`(?:^|[^a-z0-9áéíóúüñç])(?:${escaped.join('|')})(?:$|[^a-z0-9áéíóúüñç])`, 'i');
}

const SHIRT_REGEX = buildKeywordRegex(SHIRT_KEYWORDS);
const WOMEN_REGEX = buildKeywordRegex(WOMEN_KEYWORDS);
const YOUTH_REGEX = buildKeywordRegex(YOUTH_KEYWORDS);

export function isAdultMaleShirt(name: string): boolean {
  return SHIRT_REGEX.test(name) && !WOMEN_REGEX.test(name) && !YOUTH_REGEX.test(name);
}

interface DiscountRow {
  id: number;
  name: string;
  currentPrice: number;
  previousPrice: number;
  discountPercent: number;
  currency: string;
  productUrl: string;
  imageUrl: string | null;
  clubName: string;
  leagueName: string;
  discountFoundAt: Date;
}

export async function getDiscountedProducts(
  minDiscount = 30,
  adultMaleShirtsOnly = false,
  maxAgeDays = DEFAULT_MAX_AGE_DAYS,
): Promise<DiscountedProduct[]> {
  try {
    const parsed = minDiscount > 0 ? minDiscount / 100 : DEFAULT_DISCOUNT_THRESHOLD;
    const threshold = parsed > 0 && parsed <= 1 ? parsed : DEFAULT_DISCOUNT_THRESHOLD;
    const safeMaxAgeDays =
      Number.isFinite(maxAgeDays) && maxAgeDays >= 0 ? Math.floor(maxAgeDays) : DEFAULT_MAX_AGE_DAYS;

    const [rows, ratesMap] = await Promise.all([
      prisma.$queryRaw<DiscountRow[]>`
        SELECT
          p.id::int                                                                AS "id",
          p.name                                                                   AS "name",
          p.price::float8                                                          AS "currentPrice",
          ph_prev.price::float8                                                    AS "previousPrice",
          ROUND(((ph_prev.price - p.price) / ph_prev.price)::numeric * 100)::int  AS "discountPercent",
          p.currency                                                               AS "currency",
          p."productUrl"                                                           AS "productUrl",
          p."imageUrl"                                                             AS "imageUrl",
          c.name                                                                   AS "clubName",
          l.name                                                                   AS "leagueName",
          COALESCE(ph_curr."recordedAt", p."updatedAt")                           AS "discountFoundAt"
        FROM "Product"  p
        JOIN "Club"     c  ON c.id = p."clubId"
        JOIN "League"   l  ON l.id = c."leagueId"
        JOIN LATERAL (
          SELECT price
          FROM   "ProductHistory"
          WHERE  "productId" = p.id
            AND  price > p.price
            AND  currency = p.currency
          ORDER BY "recordedAt" DESC
          LIMIT  1
        ) ph_prev ON true
        LEFT JOIN LATERAL (
          SELECT "recordedAt"
          FROM   "ProductHistory"
          WHERE  "productId" = p.id
            AND  price = p.price
            AND  currency = p.currency
          ORDER BY "recordedAt" DESC
          LIMIT  1
        ) ph_curr ON true
        WHERE p."deletedAt" IS NULL
          AND p."missingSince" IS NULL
          AND c."deletedAt" IS NULL
          AND l."deletedAt" IS NULL
          AND (ph_prev.price - p.price) / ph_prev.price >= ${threshold}
          AND (ph_prev.price - p.price) / ph_prev.price < ${MAX_PLAUSIBLE_DISCOUNT}
          AND (
            ${safeMaxAgeDays}::int = 0
            OR COALESCE(ph_curr."recordedAt", p."updatedAt") >= NOW() - (${safeMaxAgeDays}::int * INTERVAL '1 day')
          )
        ORDER BY "discountFoundAt" DESC, "discountPercent" DESC
      `,
      getExchangeRates().catch(() => null),
    ]);

    const withUsd = rows
      .map((row) => {
        const rate = ratesMap?.get(row.currency);
        return {
          ...row,
          discountFoundAt: row.discountFoundAt.toISOString(),
          currentPriceUsd: rate != null ? Math.round(row.currentPrice * rate * 100) / 100 : null,
          previousPriceUsd: rate != null ? Math.round(row.previousPrice * rate * 100) / 100 : null,
        } satisfies DiscountedProduct;
      })
      .filter((item) => item.currentPriceUsd == null || item.currentPriceUsd >= MIN_PLAUSIBLE_USD);

    return adultMaleShirtsOnly ? withUsd.filter((r) => isAdultMaleShirt(r.name)) : withUsd;
  } catch (error) {
    console.error('Failed to load discounted products', error);
    return [];
  }
}
