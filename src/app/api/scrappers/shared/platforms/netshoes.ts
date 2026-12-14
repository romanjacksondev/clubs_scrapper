import type { Product } from '../Product';
import { fetchJson, type HttpRequestOptions } from '../core/httpClient';
import { normalizeProducts, resolveUrl } from '../core/parsers';

export interface NetshoesScraperConfig {
  baseUrl: string;
  category?: string;
  currency?: string;
  maxPages?: number;
  http?: HttpRequestOptions;
}

interface NetshoesItem {
  name?: string;
  productSlug?: string;
  salePrice?: number;
  image?: string;
  images?: string[];
}

interface NetshoesResponse {
  totalPages?: number;
  parentSkus?: NetshoesItem[];
}

export async function scrapeNetshoesStore(config: NetshoesScraperConfig): Promise<Product[]> {
  const base = config.baseUrl.replace(/\/$/, '');
  const category = config.category ?? 'camisas';
  const currency = config.currency ?? 'BRL';
  const maxPages = config.maxPages ?? 5;
  const rawItems: Array<Partial<Product>> = [];

  let page = 1;
  let totalPages = 1;

  do {
    const url = `${base}/api/friendly/${category}?page=${page}`;
    let data: NetshoesResponse;
    try {
      data = await fetchJson<NetshoesResponse>(url, {
        acceptLanguage: 'pt-BR,pt;q=0.9',
        ...config.http,
      });
    } catch (err) {
      if (page === 1) {
        console.error(`[scrapeNetshoesStore] failed for ${url}:`, err);
      }
      break;
    }

    totalPages = Math.min(data.totalPages ?? 1, maxPages);
    for (const item of data.parentSkus ?? []) {
      const price =
        typeof item.salePrice === 'number' && item.salePrice > 0 ? item.salePrice / 100 : 0;
      const productUrl = resolveUrl(item.productSlug, base);
      if (!item.name || !productUrl || price <= 0) continue;

      rawItems.push({
        name: item.name,
        productUrl,
        price,
        currency,
        imageUrl: resolveUrl(item.image ?? item.images?.[0], base),
      });
    }

    page++;
  } while (page <= totalPages);

  return normalizeProducts(rawItems, currency);
}
