import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeACMilan(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://store.acmilan.com',
    collections: ['milan-match-kit'],
    currency: 'EUR',
    http: { acceptLanguage: 'it-IT,it;q=0.9' },
  });
}
