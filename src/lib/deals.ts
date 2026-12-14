import { getExchangeRates } from './exchangeRates';
import { prisma } from './prisma';

const DEFAULT_DISCOUNT_THRESHOLD = 0.3;
export const DEFAULT_MAX_AGE_DAYS = 7;
const MAX_PLAUSIBLE_DISCOUNT = 0.95;
const MIN_PLAUSIBLE_USD = 3;

const SHIRT_KEYWORDS = [
  'shirt',
  'jersey',
  'maillot',
  'trikot',
  'camiseta',
  'maglia',
  'camisa',
  'camisola',
  'casaca',
];

// In Brazilian Portuguese, "camiseta" almost exclusively refers to casual cotton T-shirts,
// whereas football jerseys are called "camisa".
const BR_SHIRT_KEYWORDS = SHIRT_KEYWORDS.filter((k) => k !== 'camiseta');

const COMPOUND_SHIRT_REGEX =
  /(?:^|[^a-z0-9])(?:[a-z]*trikot|(?:thuis|uit|derde|vierde|keepers?|wedstrijd|voetbal|jubileum|trainings?)shirt)(?:$|[^a-z0-9])/i;

const NON_SHIRT_KEYWORDS = [
  't-shirt',
  'tshirt',
  't shirt',
  't-shirts',
  'tshirts',
  'tee',
  'tees',
  'polo',
  'poloshirt',
  'polos',
  'chomba',
  'sweatshirt',
  'hoodie',
  'hoody',
  'pullover',
  'fleece',
  'jacket',
  'anorak',
  'windbreaker',
  'regenjas',
  'buzo',
  'campera',
  'gilet',
  'vest',
  'sleeveless',
  'singlet',
  'tank',
  'regata',
  'musculosa',
  'cropped',
  'crop',
  'lifestyle',
  'casual',
  'oversized',
  'basica',
  'basico',
  'shorts',
  'trousers',
  'pants',
  'joggers',
  'leggings',
  'calca',
  'calcao',
  'bermuda',
  'pantalon',
  'socks',
  'sock',
  'meiao',
  'medias',
  'kousen',
  'keyring',
  'keychain',
  'magnet',
  'mug',
  'bottle',
  'poster',
  'pin',
  'badge',
  'patch',
  'sticker',
  'flag',
  'scarf',
  'sjaal',
  'cap',
  'hat',
  'beanie',
  'bag',
  'backpack',
  'ball',
  'towel',
  'blanket',
  'cushion',
  'pillow',
  'pyjama',
  'pajama',
  'pijama',
  'boxer',
  'underwear',
  'doll',
  'teddy',
  'bear',
  'pet',
  'dog',
  'cat',
  'frame',
  'wielershirt',
];

const NON_SHIRT_URL_KEYWORDS = [
  't shirt',
  'tshirt',
  'tee',
  'tees',
  'polo',
  'poloshirt',
  'sweatshirt',
  'hoodie',
  'hoody',
  'lifestyle',
  'casual',
  'oversized',
  'regata',
  'musculosa',
  'chomba',
  'pyjama',
  'pajama',
  'pijama',
  'wielershirt',
];

const WOMEN_KEYWORDS = [
  'women',
  'womens',
  "women's",
  "womens'",
  'woman',
  "woman's",
  'ladies',
  'lady',
  'female',
  'girl',
  'girls',
  "girl's",
  "girls'",
  'wmns',
  'wmn',
  "w's",
  'feminino',
  'feminina',
  'femininos',
  'femininas',
  'femenino',
  'femenina',
  'femeninos',
  'femeninas',
  'fem',
  'mulher',
  'mulheres',
  'mujer',
  'mujeres',
  'senhora',
  'senhoras',
  'senora',
  'senoras',
  'dama',
  'damas',
  'dames',
  'dame',
  'vrouwen',
  'vrouw',
  'meisjes',
  'meisje',
  'damen',
  'frau',
  'frauen',
  'madchen',
  'maedchen',
  'donna',
  'donne',
  'femminile',
  'femminili',
  'ragazza',
  'ragazze',
  'bambina',
  'bambine',
  'femme',
  'femmes',
  'feminin',
  'feminine',
  'fille',
  'filles',
  'nina',
  'ninas',
  'chica',
  'chicas',
  'menina',
  'meninas',
  'babylook',
  'baby look',
];

const YOUTH_KEYWORDS = [
  'kids',
  'kid',
  "kid's",
  "kids'",
  'youth',
  'youths',
  "youth's",
  'yth',
  'junior',
  'juniors',
  "junior's",
  'jr',
  'jnr',
  'child',
  'children',
  "children's",
  'baby',
  'babies',
  'mini',
  'minikit',
  'toddler',
  'toddlers',
  'infant',
  'infants',
  'newborn',
  'boy',
  'boys',
  "boy's",
  "boys'",
  'teen',
  'teens',
  'preschool',
  'little',
  'juvenil',
  'juvenis',
  'juveniles',
  'infantil',
  'infantis',
  'infantiles',
  'infanto',
  'infantojuvenil',
  'joven',
  'jovenes',
  'nino',
  'ninos',
  'chico',
  'chicos',
  'crianca',
  'criancas',
  'menino',
  'meninos',
  'bebe',
  'bebes',
  'cadete',
  'alevin',
  'benjamin',
  'prebenjamin',
  'kinderen',
  'kinder',
  'kind',
  'jongens',
  'jongen',
  'jeugd',
  'peuter',
  'kleuter',
  'jungen',
  'junge',
  'jugend',
  'nachwuchs',
  'bambini',
  'bambino',
  'ragazzo',
  'ragazzi',
  'giovanile',
  'neonato',
  'enfant',
  'enfants',
  'garcon',
  'garcons',
  'jeune',
  'jeunes',
];

const COMPOUND_WOMEN_REGEX =
  /(?:^|[^a-z0-9])(?:damen|frauen|dames|vrouwen|meisjes)(?:trikot|shirt|kit|tenue)(?:$|[^a-z0-9])/i;

const COMPOUND_YOUTH_REGEX =
  /(?:^|[^a-z0-9])(?:kinder|jugend|jongens|baby|mini|junior)(?:trikot|shirt|kit|tenue)(?:$|[^a-z0-9])/i;

const YOUTH_AGE_RANGE_REGEX =
  /(?:^|[^a-z0-9])\d{1,2}\s*[-/]\s*\d{1,2}\s*(?:y|yr|yrs|years?|m|mos?|months?|anos|ans)(?:$|[^a-z0-9])/i;

// Club names containing words like "Juniors" or "Boys" must not trigger youth exclusion.
const SAFE_CLUB_PHRASES = [
  'boca juniors',
  'argentinos juniors',
  "newell's old boys",
  'newells old boys',
  'old boys',
  'all boys',
  'young boys',
];

export type ShippingStatus = 'YES' | 'NO' | 'UNKNOWN';

export interface DiscountedProduct {
  id: number;
  name: string;
  currentPrice: number;
  previousPrice: number;
  discountPercent: number;
  currency: string;
  productUrl: string;
  imageUrl: string | null;
  inStock: boolean | null;
  availableSizes: string[];
  clubName: string;
  leagueName: string;
  shipsToArgentina: ShippingStatus;
  shippingNote: string | null;
  currentPriceUsd: number | null;
  previousPriceUsd: number | null;
  discountFoundAt: string;
  isAdultMaleShirt: boolean;
}

function normalizeForMatching(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildKeywordRegex(keywords: string[]): RegExp {
  const escaped = keywords.map(escapeRegex);
  return new RegExp(`(?:^|[^a-z0-9])(?:${escaped.join('|')})(?:$|[^a-z0-9])`, 'i');
}

function stripSafeClubContext(normalized: string, clubName?: string): string {
  let cleaned = normalized;
  if (clubName) {
    const normalizedClub = normalizeForMatching(clubName).replace(/[-_/+.]+/g, ' ').trim();
    if (normalizedClub.length >= 3) {
      cleaned = cleaned.replace(new RegExp(escapeRegex(normalizedClub), 'gi'), ' ');
    }
  }
  for (const phrase of SAFE_CLUB_PHRASES) {
    cleaned = cleaned.replace(new RegExp(escapeRegex(phrase), 'gi'), ' ');
  }
  return cleaned;
}

function extractNormalizedPath(productUrl?: string): string {
  if (!productUrl) return '';
  try {
    const pathname = decodeURIComponent(new URL(productUrl).pathname);
    return normalizeForMatching(pathname).replace(/[-_/+.]+/g, ' ');
  } catch {
    return '';
  }
}

const SHIRT_REGEX = buildKeywordRegex(SHIRT_KEYWORDS);
const BR_SHIRT_REGEX = buildKeywordRegex(BR_SHIRT_KEYWORDS);
const NON_SHIRT_REGEX = buildKeywordRegex(NON_SHIRT_KEYWORDS);
const NON_SHIRT_URL_REGEX = buildKeywordRegex(NON_SHIRT_URL_KEYWORDS);
const WOMEN_REGEX = buildKeywordRegex(WOMEN_KEYWORDS);
const YOUTH_REGEX = buildKeywordRegex(YOUTH_KEYWORDS);

export interface AdultMaleShirtContext {
  productUrl?: string;
  clubName?: string;
  leagueName?: string;
}

export function isAdultMaleShirt(name: string, context?: AdultMaleShirtContext): boolean {
  const normalizedName = normalizeForMatching(name);
  const isBrazilLeague =
    context?.leagueName != null && normalizeForMatching(context.leagueName) === 'brasileirao';

  const shirtMatcher = isBrazilLeague ? BR_SHIRT_REGEX : SHIRT_REGEX;
  const looksLikeShirt = shirtMatcher.test(normalizedName) || COMPOUND_SHIRT_REGEX.test(normalizedName);
  if (!looksLikeShirt) return false;

  if (NON_SHIRT_REGEX.test(normalizedName)) return false;

  const cleanedName = stripSafeClubContext(normalizedName, context?.clubName);
  if (
    WOMEN_REGEX.test(cleanedName) ||
    COMPOUND_WOMEN_REGEX.test(cleanedName) ||
    YOUTH_REGEX.test(cleanedName) ||
    COMPOUND_YOUTH_REGEX.test(cleanedName) ||
    YOUTH_AGE_RANGE_REGEX.test(cleanedName)
  ) {
    return false;
  }

  const normalizedPath = extractNormalizedPath(context?.productUrl);
  if (normalizedPath) {
    const cleanedPath = stripSafeClubContext(normalizedPath, context?.clubName);
    if (
      NON_SHIRT_URL_REGEX.test(cleanedPath) ||
      WOMEN_REGEX.test(cleanedPath) ||
      COMPOUND_WOMEN_REGEX.test(cleanedPath) ||
      YOUTH_REGEX.test(cleanedPath) ||
      COMPOUND_YOUTH_REGEX.test(cleanedPath) ||
      YOUTH_AGE_RANGE_REGEX.test(cleanedPath)
    ) {
      return false;
    }
  }

  return true;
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
  inStock: boolean | null;
  availableSizes: string[];
  clubName: string;
  leagueName: string;
  shipsToArgentina: string;
  shippingNote: string | null;
  discountFoundAt: Date;
}

function toShippingStatus(raw: string | null | undefined): ShippingStatus {
  if (raw === 'YES' || raw === 'NO') return raw;
  return 'UNKNOWN';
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
          p."inStock"                                                              AS "inStock",
          COALESCE(p."availableSizes", ARRAY[]::text[])                            AS "availableSizes",
          c.name                                                                   AS "clubName",
          l.name                                                                   AS "leagueName",
          c."shipsToArgentina"                                                     AS "shipsToArgentina",
          c."shippingNote"                                                         AS "shippingNote",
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
      getExchangeRates().catch((err) => {
        console.error('Failed to load exchange rates', err);
        return null;
      }),
    ]);

    const withUsd = rows
      .map((row) => {
        const normalizedCurrency = row.currency.trim().toUpperCase();
        const lookupCurrency = normalizedCurrency === 'ECU' ? 'USD' : normalizedCurrency;
        const rate = lookupCurrency === 'USD' ? 1 : ratesMap?.get(lookupCurrency);
        return {
          ...row,
          availableSizes: Array.isArray(row.availableSizes) ? row.availableSizes : [],
          shipsToArgentina: toShippingStatus(row.shipsToArgentina),
          discountFoundAt: row.discountFoundAt.toISOString(),
          currentPriceUsd: rate != null ? Math.round(row.currentPrice * rate * 100) / 100 : null,
          previousPriceUsd: rate != null ? Math.round(row.previousPrice * rate * 100) / 100 : null,
          isAdultMaleShirt: isAdultMaleShirt(row.name, {
            productUrl: row.productUrl,
            clubName: row.clubName,
            leagueName: row.leagueName,
          }),
        } satisfies DiscountedProduct;
      })
      .filter((item) => item.currentPriceUsd == null || item.currentPriceUsd >= MIN_PLAUSIBLE_USD);

    return adultMaleShirtsOnly ? withUsd.filter((r) => r.isAdultMaleShirt) : withUsd;
  } catch (error) {
    console.error('Failed to load discounted products', error);
    return [];
  }
}
