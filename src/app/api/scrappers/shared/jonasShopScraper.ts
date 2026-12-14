import type { Product } from './Product';
import { fetchJson } from './core/httpClient';
import { normalizeProducts, normalizeSizes, parsePrice, resolveUrl } from './core/parsers';

/**
 * Generic scraper for clubs whose official store runs on the JonasSports platform
 * (Brentford, Brighton, Burnley, Fulham, Norwich, Southampton, etc.).
 *
 * JonasSports pages are NOT server-rendered — products are fetched client-side via an
 * internal AJAX endpoint (/api/product/catalogue/list/getdetails.php).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractImageUrl(doc: any, base: string): string | null {
  const candidates = [
    doc.image_link,
    typeof doc.image === 'string' ? doc.image : doc.image?.listing,
    doc.thumb,
    doc.thumbnail,
  ];
  for (const candidate of candidates) {
    const resolved = resolveUrl(candidate, base);
    if (resolved) return resolved;
  }
  return null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractJonasSizes(doc: any): string[] {
  const candidates: unknown[] = [];
  const rawLists = [doc.available_sizes, doc.sizes, doc.size_options, doc.variants];
  for (const list of rawLists) {
    if (!Array.isArray(list)) continue;
    for (const entry of list) {
      if (typeof entry === 'string') {
        candidates.push(entry);
      } else if (entry && typeof entry === 'object') {
        const qty =
          typeof entry.stock === 'number'
            ? entry.stock
            : typeof entry.qty === 'number'
              ? entry.qty
              : null;
        if (qty === null || qty > 0) {
          candidates.push(entry.size ?? entry.name ?? entry.label ?? entry.title);
        }
      }
    }
  }
  return normalizeSizes(candidates);
}

export interface JonasShopOptions {
  websalesBrch?: string;
  listingType?: string;
}

export async function scrapeJonasShop(
  baseUrl: string,
  kitListPath: string,
  categoryId: number,
  currency = 'GBP',
  subId: number | string = '',
  opts: JonasShopOptions = {},
): Promise<Product[]> {
  const base = baseUrl.replace(/\/$/, '');
  const referer = `${base}/${kitListPath.replace(/^\//, '')}`;
  const apiUrl = `${base}/api/product/catalogue/list/getdetails.php`;

  const body = new URLSearchParams({
    id: String(categoryId),
    subid: String(subId),
    star_shirt: 'Y',
    display_oos: 'N',
    websales_brch: opts.websalesBrch ?? '300',
    listing_type: opts.listingType ?? '234',
    quickview: 'N',
    criteria: '',
    use_basecolour: 'false',
    start: '0',
  }).toString();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data = await fetchJson<{ results?: { docs?: any[] } }>(apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'X-Requested-With': 'XMLHttpRequest',
    },
    accept: 'application/json, text/javascript, */*; q=0.01',
    acceptLanguage: 'en-US,en;q=0.9',
    referer,
    origin: base,
    body,
  });

  const docs = data?.results?.docs ?? [];

  return normalizeProducts(
    docs.map((doc) => {
      const availableSizes = extractJonasSizes(doc);
      return {
        name: typeof doc.title === 'string' ? doc.title : '',
        price: parsePrice(doc.price?.rrp) ?? 0,
        productUrl: resolveUrl(doc.link, base) ?? '',
        imageUrl: extractImageUrl(doc, base),
        currency,
        // JonasSports API is queried with display_oos='N', so returned items are in stock.
        inStock: true,
        ...(availableSizes.length > 0 ? { availableSizes } : {}),
      };
    }),
    currency,
  );
}
