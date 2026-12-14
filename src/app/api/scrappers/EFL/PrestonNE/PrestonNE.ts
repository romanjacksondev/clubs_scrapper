import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapePrestonNE(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://shop.pnefc.net',
    collections: ['25-26-all-kits'],
    currency: 'GBP',
    http: { acceptLanguage: 'en-GB,en;q=0.9' },
  });
}
