// Borussia Mönchengladbach official store (shop.borussia.de) — Scayle SSR.
import type { Product } from '../../shared/Product';
import { scrapeCatalog } from '../../shared/platforms/catalog';

const BASE_URL = 'https://shop.borussia.de';

export default function scrapeBorussiaMönchengladbach(): Promise<Product[]> {
  return scrapeCatalog({
    baseUrl: BASE_URL,
    urls: [
      `${BASE_URL}/de-de/trikots/trikots-2627`,
      `${BASE_URL}/de-de/trikots/trikots-2526`,
    ],
    mode: 'http',
    currency: 'EUR',
    selectors: {
      card: 'li[id^="search-result-item-product-"]',
      name: 'div.grid-rows-2 > div:first-child',
      link: 'a[href*="/de-de/p/"]',
      price: 'div.grid-rows-2 span',
      image: 'img',
    },
    http: { acceptLanguage: 'de-DE,de;q=0.9' },
  });
}
