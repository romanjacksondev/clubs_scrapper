import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeMonza(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://zeroplayer.it',
    collections: ['new-maglie-gare-ac-monza'],
    currency: 'EUR',
    http: { acceptLanguage: 'it-IT,it;q=0.9' },
  });
}
