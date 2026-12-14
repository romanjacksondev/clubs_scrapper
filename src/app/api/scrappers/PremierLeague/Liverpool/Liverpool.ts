// Liverpool FC official store (store.liverpoolfc.com) — Nuxt 3 SPA.
import type { Product } from '../../shared/Product';
import { scrapeCatalog } from '../../shared/platforms/catalog';

const BASE_URL = 'https://store.liverpoolfc.com';

export default function scrapeLiverpool(): Promise<Product[]> {
  return scrapeCatalog({
    baseUrl: BASE_URL,
    urls: [
      `${BASE_URL}/kit/home-kit`,
      `${BASE_URL}/kit/away-kit`,
      `${BASE_URL}/kit/third-kit`,
      `${BASE_URL}/kit/goalkeeper`,
    ],
    mode: 'browser',
    currency: 'GBP',
    selectors: {
      card: 'a[data-testid="product-card"]',
      name: ':self',
      nameAttr: 'title',
      price: ':self',
      priceRegex: /£\s*(\d+(?:,\d{3})*(?:\.\d{2})?)/,
      image: 'img',
    },
    browser: {
      waitUntil: 'domcontentloaded',
      waitForSelector: 'a[data-testid="product-card"]',
      extraWaitMs: 1_500,
      timeoutMs: 25_000,
    },
  });
}
