// CA Osasuna official store (tienda.osasuna.es) — Magento 2 SSR.
import type { Product } from '../../shared/Product';
import { CATALOG_PRESETS, scrapeCatalog } from '../../shared/platforms/catalog';

const BASE_URL = 'https://tienda.osasuna.es';

export default function scrapeOsasuna(): Promise<Product[]> {
  return scrapeCatalog({
    baseUrl: BASE_URL,
    urls: [
      `${BASE_URL}/macron/equipaciones/primera-equipacion`,
      `${BASE_URL}/macron/equipaciones/segunda-equipacion`,
      `${BASE_URL}/macron/equipaciones/tercera-equipacion`,
    ],
    mode: 'http',
    currency: 'EUR',
    selectors: CATALOG_PRESETS.magento,
    http: { acceptLanguage: 'es-ES,es;q=0.9' },
  });
}
