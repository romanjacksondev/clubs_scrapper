import type { Product } from '../Product';
import { fetchJson, type HttpRequestOptions } from '../core/httpClient';
import {
  normalizeProducts,
  normalizeSize,
  normalizeSizes,
  parsePrice,
  resolveUrl,
} from '../core/parsers';

interface ShopifyVariant {
  title?: string;
  option1?: string | null;
  option2?: string | null;
  option3?: string | null;
  price?: string | number;
  available?: boolean;
}

interface ShopifyImage {
  src?: string;
}

export interface ShopifyRawProduct {
  title?: string;
  handle?: string;
  product_type?: string;
  tags?: string[] | string;
  variants?: ShopifyVariant[];
  images?: ShopifyImage[];
}

export interface ShopifyScraperConfig {
  baseUrl: string;
  currency: string;
  /** Collection slugs under `/collections/<slug>/products.json`; omit to query `/products.json` */
  collections?: string[];
  /** Optional custom product path prefix (defaults to `/products`) */
  productPathPrefix?: string;
  /** Max pages per collection (250 products/page, defaults to 3) */
  maxPages?: number;
  /** Optional extra query params (e.g. `{ country: 'GB' }`) */
  queryParams?: Record<string, string>;
  http?: HttpRequestOptions;
  /** Optional filter on raw Shopify product */
  filter?: (raw: ShopifyRawProduct) => boolean;
}

export async function scrapeShopifyStore(config: ShopifyScraperConfig): Promise<Product[]> {
  const base = config.baseUrl.replace(/\/$/, '');
  const prefix = (config.productPathPrefix ?? '/products').replace(/\/$/, '');
  const maxPages = config.maxPages ?? 3;
  const targets = config.collections?.length
    ? config.collections.map((slug) => `${base}/collections/${slug}/products.json`)
    : [`${base}/products.json`];

  const rawItems: Array<Partial<Product>> = [];

  for (const endpoint of targets) {
    for (let page = 1; page <= maxPages; page++) {
      const params = new URLSearchParams({
        limit: '250',
        page: String(page),
        ...config.queryParams,
      });
      const url = `${endpoint}?${params.toString()}`;
      let data: { products?: ShopifyRawProduct[] };
      try {
        data = await fetchJson<{ products?: ShopifyRawProduct[] }>(url, config.http);
      } catch (err) {
        if (page === 1) {
          console.error(`[scrapeShopifyStore] failed for ${url}:`, err);
        }
        break;
      }

      const list = data?.products ?? [];
      if (list.length === 0) break;

      for (const item of list) {
        if (config.filter && !config.filter(item)) continue;
        if (!item.title || !item.handle) continue;

        const variants = item.variants ?? [];
        const hasAvailability = variants.some((v) => typeof v.available === 'boolean');
        const availableVariants = variants.filter((v) => v.available !== false);
        const firstAvailable = availableVariants[0];
        const price = parsePrice(firstAvailable?.price ?? variants[0]?.price);
        if (price === null) continue;

        const inStock = hasAvailability ? availableVariants.length > 0 : undefined;
        const sizeCandidates = availableVariants.map(
          (v) =>
            normalizeSize(v.option1) ??
            normalizeSize(v.option2) ??
            normalizeSize(v.option3) ??
            normalizeSize(v.title),
        );
        const availableSizes = inStock === false ? [] : normalizeSizes(sizeCandidates);
        const anyVariantHadSize =
          availableSizes.length > 0 ||
          variants.some(
            (v) =>
              normalizeSize(v.option1) ??
              normalizeSize(v.option2) ??
              normalizeSize(v.option3) ??
              normalizeSize(v.title),
          );

        rawItems.push({
          name: item.title,
          productUrl: `${base}${prefix}/${item.handle}`,
          price,
          currency: config.currency,
          imageUrl: resolveUrl(item.images?.[0]?.src, base),
          ...(inStock !== undefined ? { inStock } : {}),
          ...(anyVariantHadSize || inStock === false ? { availableSizes } : {}),
        });
      }

      if (list.length < 250) break;
    }
  }

  return normalizeProducts(rawItems, config.currency);
}
