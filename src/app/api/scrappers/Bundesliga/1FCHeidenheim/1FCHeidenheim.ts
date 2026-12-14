// 1. FC Heidenheim official store (merchandising-onlineshop.com/fcheidenheim) — Magento 2.
import type { Product } from '../../shared/Product';
import { CATALOG_PRESETS, scrapeCatalog } from '../../shared/platforms/catalog';

const STORE_BASE = 'https://www.merchandising-onlineshop.com/fcheidenheim';

export default function scrapeFCHeidenheim(): Promise<Product[]> {
  return scrapeCatalog({
    baseUrl: STORE_BASE,
    urls: [`${STORE_BASE}/trikots.html`],
    mode: 'browser',
    currency: 'EUR',
    selectors: CATALOG_PRESETS.magento,
    browser: {
      locale: 'de-DE',
      acceptLanguage: 'de-DE,de;q=0.9',
      waitUntil: 'domcontentloaded',
      waitForSelector: 'li.item.product',
      extraWaitMs: 1_500,
      timeoutMs: 30_000,
    },
  });
}
