// VfL Wolfsburg official store (shop.vfl-wolfsburg.de) — Shopware 6.
import type { Product } from '../../shared/Product';
import { CATALOG_PRESETS, scrapeCatalog } from '../../shared/platforms/catalog';

const BASE_URL = 'https://shop.vfl-wolfsburg.de';

export default function scrapeVfLWolfsburg(): Promise<Product[]> {
  return scrapeCatalog({
    baseUrl: BASE_URL,
    urls: [
      `${BASE_URL}/trikots-co/spieloutfits/heim/`,
      `${BASE_URL}/trikots-co/spieloutfits/auswaerts/`,
      `${BASE_URL}/trikots-co/spieloutfits/torwart/`,
    ],
    mode: 'http',
    currency: 'EUR',
    selectors: CATALOG_PRESETS.shopware,
    http: { acceptLanguage: 'de-DE,de;q=0.9' },
  });
}
