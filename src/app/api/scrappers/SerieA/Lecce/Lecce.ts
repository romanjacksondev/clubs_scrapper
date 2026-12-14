import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeLecce(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://www.usleccestore.it',
    collections: ['kit-gara'],
    currency: 'EUR',
    http: { acceptLanguage: 'it-IT,it;q=0.9' },
  });
}
