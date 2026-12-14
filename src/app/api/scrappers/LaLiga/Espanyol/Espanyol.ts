// RCD Espanyol official store (shop.rcdespanyol.com) — PrestaShop.
import type { Product } from '../../shared/Product';
import { CATALOG_PRESETS, scrapeCatalog } from '../../shared/platforms/catalog';

const BASE_URL = 'https://shop.rcdespanyol.com';

export default function scrapeEspanyol(): Promise<Product[]> {
  return scrapeCatalog({
    baseUrl: BASE_URL,
    urls: [
      `${BASE_URL}/ca/2015-equipacions-2627`,
      `${BASE_URL}/ca/2023-1-equipacio`,
      `${BASE_URL}/ca/2024-2-equipacio`,
      `${BASE_URL}/ca/2026-3-equipacio`,
    ],
    mode: 'http',
    currency: 'EUR',
    selectors: CATALOG_PRESETS.prestashop,
    http: { acceptLanguage: 'es-ES,es;q=0.9' },
  });
}
