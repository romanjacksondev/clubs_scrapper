import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeIpswichTown(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://shop.itfc.co.uk',
    collections: ['kit'],
    currency: 'GBP',
    http: { acceptLanguage: 'en-GB,en;q=0.9' },
  });
}
