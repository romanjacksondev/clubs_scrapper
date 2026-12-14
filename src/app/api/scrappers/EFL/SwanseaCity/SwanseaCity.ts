import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeSwanseaCity(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://store.swanseacity.com',
    collections: ['home-kit', 'away', 'third'],
    currency: 'GBP',
    http: { acceptLanguage: 'en-GB,en;q=0.9' },
  });
}
