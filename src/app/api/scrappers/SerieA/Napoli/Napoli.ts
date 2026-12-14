import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeNapoli(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://store.sscnapoli.it',
    collections: ['ea7-maglie-gara'],
    currency: 'EUR',
    http: { acceptLanguage: 'it-IT,it;q=0.9' },
  });
}
