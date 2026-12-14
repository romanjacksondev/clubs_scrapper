/**
 * Scraper helpers for Fenicio eCommerce platform stores (Uruguay).
 *
 * Products are embedded as HTML-entity-encoded JSON inside category pages.
 * A single fetch is sufficient — names, prices and images are present in initial HTML.
 */

import type { Product } from './Product';
import { fetchHtml } from './core/httpClient';
import { normalizeProducts, resolveUrl } from './core/parsers';

const MGRSPORT_BASE = 'https://www.mgrsport.uy';

// Matches one size-variant entry: url, base product name, price
const VARIANT_RE =
  /"url":"([^"]+)","tieneStock":[^}]+},"nomPresentacion":"[^"]*","nombre":"([^"]+)","nombreCompleto":"[^"]+","precioMonto":(\d+)/g;

/**
 * Scrape any Fenicio store by providing the full category page URL.
 */
export async function scrapeFenicio(pageUrl: string): Promise<Product[]> {
  const rawHtml = await fetchHtml(pageUrl, {
    accept: 'text/html',
    acceptLanguage: 'es-UY,es;q=0.9',
  });

  // Decode HTML entities embedded by Fenicio
  const html = rawHtml.replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const origin = new URL(pageUrl).origin;

  const rawItems: Array<Partial<Product>> = [];

  for (const m of html.matchAll(VARIANT_RE)) {
    const [, rawUrl, rawName, priceStr] = m;

    // Decode unicode escapes embedded by PHP (e.g. \u00d1 -> Ñ)
    const name = rawName.replace(/\\u([\da-fA-F]{4})/g, (_, h) =>
      String.fromCharCode(parseInt(h, 16)),
    );

    const productUrl = resolveUrl(rawUrl.replace(/\\\//g, '/'), origin);
    const price = Number.parseInt(priceStr, 10);
    if (!name || !productUrl || price <= 0) continue;

    rawItems.push({
      name,
      productUrl,
      price,
      currency: 'UYU',
    });
  }

  return normalizeProducts(rawItems, 'UYU');
}

/**
 * Convenience wrapper for clubs hosted on mgrsport.uy.
 */
export async function scrapeMgrsportClub(clubSlug: string): Promise<Product[]> {
  return scrapeFenicio(`${MGRSPORT_BASE}/${clubSlug}`);
}
