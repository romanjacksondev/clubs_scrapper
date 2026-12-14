import type { Product } from '../Product';
import { fetchJson, type HttpRequestOptions } from '../core/httpClient';
import { normalizeProducts, resolveUrl } from '../core/parsers';

export interface WooRawProduct {
  name?: string;
  slug?: string;
  permalink?: string;
  prices?: {
    price?: string;
    currency_code?: string;
    currency_minor_unit?: number;
  };
  images?: Array<{ src?: string; thumbnail?: string }>;
}

export interface WooCommerceScraperConfig {
  baseUrl: string;
  currency: string;
  /** Optional WooCommerce category slug or numeric ID */
  category?: string | number;
  /** Optional custom API path (defaults to `/wp-json/wc/store/v1/products`) */
  apiPath?: string;
  /** Fallback product path prefix if `permalink` is missing (defaults to `/product`) */
  productPathPrefix?: string;
  maxPages?: number;
  http?: HttpRequestOptions;
  filter?: (raw: WooRawProduct) => boolean;
}

export async function scrapeWooCommerceStore(config: WooCommerceScraperConfig): Promise<Product[]> {
  const base = config.baseUrl.replace(/\/$/, '');
  const apiPath = config.apiPath ?? '/wp-json/wc/store/v1/products';
  const productPrefix = (config.productPathPrefix ?? '/product').replace(/\/$/, '');
  const maxPages = config.maxPages ?? 5;
  const pageSize = 100;

  const rawItems: Array<Partial<Product>> = [];

  for (let page = 1; page <= maxPages; page++) {
    const params = new URLSearchParams({
      per_page: String(pageSize),
      page: String(page),
    });
    if (config.category !== undefined) {
      params.set('category', String(config.category));
    }

    const url = `${base}${apiPath}?${params.toString()}`;
    let data: WooRawProduct[];
    try {
      data = await fetchJson<WooRawProduct[]>(url, config.http);
    } catch (err) {
      if (page === 1) {
        console.error(`[scrapeWooCommerceStore] failed for ${url}:`, err);
      }
      break;
    }

    if (!Array.isArray(data) || data.length === 0) break;

    for (const item of data) {
      if (config.filter && !config.filter(item)) continue;
      const minorUnit = item.prices?.currency_minor_unit ?? 2;
      const rawInt = Number.parseInt(item.prices?.price ?? '0', 10);
      const price = Number.isFinite(rawInt) && rawInt > 0 ? rawInt / Math.pow(10, minorUnit) : 0;
      const productUrl =
        resolveUrl(item.permalink, base) ??
        (item.slug ? `${base}${productPrefix}/${item.slug}` : null);
      if (!item.name || !productUrl || price <= 0) continue;

      rawItems.push({
        name: item.name,
        productUrl,
        price,
        currency: item.prices?.currency_code ?? config.currency,
        imageUrl: resolveUrl(item.images?.[0]?.src ?? item.images?.[0]?.thumbnail, base),
      });
    }

    if (data.length < pageSize) break;
  }

  return normalizeProducts(rawItems, config.currency);
}
