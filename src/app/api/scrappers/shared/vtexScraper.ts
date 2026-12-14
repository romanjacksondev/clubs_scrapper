import type { Product } from './Product';
import { fetchJson, type HttpRequestOptions } from './core/httpClient';
import {
  normalizeProducts,
  normalizeSize,
  normalizeSizes,
  parsePrice,
  resolveUrl,
} from './core/parsers';

const PAGE_SIZE = 50;

export interface VtexScraperConfig {
  baseUrl: string;
  /** Numeric categoryId (e.g. 12) or full fq path (e.g. 'C:/3/6/' or 'H:137') */
  category?: number | string;
  /** Full-text search term (`?ft=<term>`) when category tree isn't used */
  searchTerm?: string;
  /** Path-based VTEX search (e.g. `'vestuario/camisas-de-futebol'`) */
  searchPath?: string;
  currency?: string;
  acceptLanguage?: string;
  maxPages?: number;
  http?: HttpRequestOptions;
}

/**
 * Generic VTEX catalog scraper supporting category IDs, fq strings, full-text (`ft`), and path searches.
 */
export async function scrapeVtex(config: VtexScraperConfig): Promise<Product[]> {
  const base = config.baseUrl.replace(/\/$/, '');
  const currency = config.currency ?? 'BRL';
  const maxPages = config.maxPages ?? 6;
  const rawItems: Array<Partial<Product>> = [];

  for (let page = 0; page < maxPages; page++) {
    const from = page * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;
    const pathSegment = config.searchPath ? `/${config.searchPath.replace(/^\//, '')}` : '';
    const params = new URLSearchParams({ _from: String(from), _to: String(to) });
    if (config.category !== undefined) {
      const fq = typeof config.category === 'number' ? `C:/${config.category}/` : config.category;
      params.set('fq', fq);
    } else if (config.searchTerm) {
      params.set('ft', config.searchTerm);
    }
    const url = `${base}/api/catalog_system/pub/products/search${pathSegment}?${params.toString()}`;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let items: any[];
    try {
      items = await fetchJson<any[]>(url, {
        acceptLanguage: config.acceptLanguage ?? 'pt-BR,pt;q=0.9',
        ...config.http,
      });
    } catch (err) {
      if (page === 0) {
        console.error(`[scrapeVtex] failed for ${url}:`, err);
      }
      break;
    }

    if (!Array.isArray(items) || items.length === 0) break;

    for (const item of items) {
      const name = item.productName;
      const productUrl = resolveUrl(item.link, base);
      const skus = Array.isArray(item.items) ? item.items : [];
      const imageUrl = resolveUrl(skus[0]?.images?.[0]?.imageUrl, base);

      let bestAvailablePrice: number | null = null;
      let fallbackPrice: number | null = null;
      let hasStockSignal = false;
      let anyAvailable = false;
      let anySizeSignal = false;
      const availableSizeCandidates: Array<string | null> = [];

      for (const sku of skus) {
        const offer = sku?.sellers?.[0]?.commertialOffer;
        const skuPrice = parsePrice(offer?.Price);
        if (skuPrice !== null && fallbackPrice === null) {
          fallbackPrice = skuPrice;
        }

        const qty =
          typeof offer?.AvailableQuantity === 'number' ? offer.AvailableQuantity : null;
        const explicitAvail =
          typeof offer?.IsAvailable === 'boolean' ? offer.IsAvailable : null;
        if (qty !== null || explicitAvail !== null) {
          hasStockSignal = true;
        }
        const skuAvailable =
          qty !== null ? qty > 0 : explicitAvail !== null ? explicitAvail : true;

        const sizeCandidate =
          normalizeSize(sku?.Tamanho?.[0]) ??
          normalizeSize(sku?.Talle?.[0]) ??
          normalizeSize(sku?.Size?.[0]) ??
          normalizeSize(sku?.Talla?.[0]) ??
          normalizeSize(sku?.name) ??
          normalizeSize(sku?.nameComplete);
        if (sizeCandidate) {
          anySizeSignal = true;
        }

        if (skuAvailable) {
          anyAvailable = true;
          if (skuPrice !== null && (bestAvailablePrice === null || skuPrice < bestAvailablePrice)) {
            bestAvailablePrice = skuPrice;
          }
          if (sizeCandidate) {
            availableSizeCandidates.push(sizeCandidate);
          }
        }
      }

      const price = bestAvailablePrice ?? fallbackPrice;
      if (!name || !productUrl || price === null) continue;

      const inStock = hasStockSignal ? anyAvailable : undefined;
      const availableSizes = inStock === false ? [] : normalizeSizes(availableSizeCandidates);

      rawItems.push({
        name,
        productUrl,
        imageUrl,
        price,
        currency,
        ...(inStock !== undefined ? { inStock } : {}),
        ...(anySizeSignal || inStock === false ? { availableSizes } : {}),
      });
    }

    if (items.length < PAGE_SIZE) break;
  }

  return normalizeProducts(rawItems, currency);
}

/**
 * Backwards-compatible positional wrapper for existing VTEX club scrapers.
 */
export async function scrapeVtexStore(
  baseUrl: string,
  categoryId: number | string,
  currency = 'BRL',
): Promise<Product[]> {
  return scrapeVtex({ baseUrl, category: categoryId, currency });
}
