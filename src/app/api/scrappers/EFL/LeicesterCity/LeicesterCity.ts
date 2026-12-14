// Leicester City FC official store (shop.lcfc.com) — Vue SPA.
import type { Product } from '../../shared/Product';
import { scrapeCatalog } from '../../shared/platforms/catalog';

const BASE_URL = 'https://shop.lcfc.com';

export default function scrapeLeicesterCity(): Promise<Product[]> {
  return scrapeCatalog({
    baseUrl: BASE_URL,
    urls: [`${BASE_URL}/en/kit/all-kit`],
    mode: 'browser',
    currency: 'GBP',
    selectors: {
      card: '.rk-product-card, [class*="product-card"]',
      name: '.rk-product-card__title, h3',
      link: 'a[data-testid="product-link"], a.rk-product-card__link, a',
      price: ':self',
      priceRegex: /£\s*(\d+(?:,\d{3})*(?:\.\d{2})?)/,
      image: 'img',
    },
    browser: {
      acceptLanguage: 'en-GB,en;q=0.9',
      waitUntil: 'domcontentloaded',
      waitForSelector: 'a[data-testid="product-link"]',
      extraWaitMs: 2_000,
      timeoutMs: 30_000,
    },
  });
}
