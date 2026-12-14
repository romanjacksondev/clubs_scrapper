import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeNewcastle(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://shop.newcastleunited.com',
    collections: ['all-25-26-home-kit', 'all-25-26-away-kit', 'all-25-26-third-kit'],
    currency: 'GBP',
    queryParams: { country: 'GB' },
    http: { acceptLanguage: 'en-GB,en;q=0.9' },
  });
}
