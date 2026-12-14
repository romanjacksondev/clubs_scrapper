import { prisma } from './prisma';

const STALE_AFTER_MS = 24 * 60 * 60 * 1000; // 24 hours
const MEMORY_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
const STALE_MEMORY_TTL_MS = 10 * 60 * 1000; // 10 minutes before retrying a failed live fetch
const FETCH_TIMEOUT_MS = 6_000;
const MIN_EXPECTED_CURRENCIES = 10;

type CachedRates = {
  map: Map<string, number>;
  expiresAt: number;
};

const globalForExchangeRates = globalThis as unknown as {
  __exchangeRatesCache?: CachedRates | null;
  __exchangeRatesInflight?: Promise<Map<string, number>> | null;
};

function buildRateMap(rawRates: Record<string, number>): Record<string, number> {
  const rateMap: Record<string, number> = { USD: 1.0 };
  for (const [currency, unitsPerUsd] of Object.entries(rawRates)) {
    if (typeof unitsPerUsd === 'number' && Number.isFinite(unitsPerUsd) && unitsPerUsd > 0) {
      rateMap[currency.trim().toUpperCase()] = 1 / unitsPerUsd;
    }
  }
  return rateMap;
}

async function fetchFromOpenErApi(): Promise<Record<string, number> | null> {
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD', {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: string; rates?: Record<string, number> };
    if (data.result !== 'success' || !data.rates) return null;
    return buildRateMap(data.rates);
  } catch (error) {
    console.warn('[exchangeRates] open.er-api.com fetch failed:', error);
    return null;
  }
}

async function fetchFromFrankfurter(): Promise<Record<string, number> | null> {
  try {
    const res = await fetch('https://api.frankfurter.dev/v1/latest?base=USD', {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { rates?: Record<string, number> };
    if (!data.rates) return null;
    return buildRateMap(data.rates);
  } catch (error) {
    console.warn('[exchangeRates] frankfurter.dev fetch failed:', error);
    return null;
  }
}

async function persistRatesToDb(rateMap: Record<string, number>): Promise<void> {
  const currencies = Object.keys(rateMap);
  const rates = currencies.map((c) => rateMap[c]);
  if (currencies.length === 0) return;

  try {
    await prisma.$executeRaw`
      INSERT INTO "ExchangeRate" ("currency", "rateToUsd", "updatedAt")
      SELECT c, r, NOW()
      FROM UNNEST(${currencies}::text[], ${rates}::float8[]) AS t(c, r)
      ON CONFLICT ("currency")
      DO UPDATE SET "rateToUsd" = EXCLUDED."rateToUsd", "updatedAt" = NOW()
    `;
  } catch (error) {
    // Non-fatal: still return the freshly fetched rates even if DB cache write fails.
    console.warn('[exchangeRates] Failed to persist exchange rates to DB:', error);
  }
}

async function loadExchangeRates(): Promise<Map<string, number>> {
  let staleDbMap: Map<string, number> | null = null;

  try {
    const rows = await prisma.exchangeRate.findMany();
    if (rows.length > 0) {
      const dbMap = new Map(rows.map((r) => [r.currency.trim().toUpperCase(), r.rateToUsd]));
      dbMap.set('USD', 1.0);
      staleDbMap = dbMap;

      const usdRow = rows.find((r) => r.currency === 'USD');
      const isFresh =
        usdRow != null &&
        Date.now() - usdRow.updatedAt.getTime() <= STALE_AFTER_MS &&
        rows.length >= MIN_EXPECTED_CURRENCIES;

      if (isFresh) {
        globalForExchangeRates.__exchangeRatesCache = {
          map: dbMap,
          expiresAt: Date.now() + MEMORY_CACHE_TTL_MS,
        };
        return dbMap;
      }
    }
  } catch (error) {
    console.warn('[exchangeRates] Failed to read DB cache, falling back to live API:', error);
  }

  const liveRateRecord = (await fetchFromOpenErApi()) ?? (await fetchFromFrankfurter());

  if (liveRateRecord) {
    // Merge with staleDbMap first so currencies only present in DB (e.g. when Frankfurter fallback
    // is used for a smaller currency set) are preserved alongside fresh major rates.
    const mergedRecord: Record<string, number> = {};
    if (staleDbMap) {
      for (const [currency, rate] of staleDbMap.entries()) {
        mergedRecord[currency] = rate;
      }
    }
    Object.assign(mergedRecord, liveRateRecord);

    await persistRatesToDb(mergedRecord);

    const liveMap = new Map(Object.entries(mergedRecord));
    globalForExchangeRates.__exchangeRatesCache = {
      map: liveMap,
      expiresAt: Date.now() + MEMORY_CACHE_TTL_MS,
    };
    return liveMap;
  }

  if (staleDbMap && staleDbMap.size > 0) {
    globalForExchangeRates.__exchangeRatesCache = {
      map: staleDbMap,
      expiresAt: Date.now() + STALE_MEMORY_TTL_MS,
    };
    return staleDbMap;
  }

  throw new Error('Exchange rate fetch failed and no cached data available');
}

/**
 * Returns a map of currency code → rate-to-USD (1 unit of currency = X USD).
 * Uses in-memory + DB caching (refreshed at most once per day) with live API fallbacks.
 */
export async function getExchangeRates(): Promise<Map<string, number>> {
  const cached = globalForExchangeRates.__exchangeRatesCache;
  if (cached && cached.expiresAt > Date.now()) {
    return cached.map;
  }

  if (!globalForExchangeRates.__exchangeRatesInflight) {
    globalForExchangeRates.__exchangeRatesInflight = loadExchangeRates().finally(() => {
      globalForExchangeRates.__exchangeRatesInflight = null;
    });
  }

  return globalForExchangeRates.__exchangeRatesInflight;
}
