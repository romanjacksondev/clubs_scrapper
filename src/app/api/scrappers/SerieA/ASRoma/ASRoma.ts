import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeASRoma(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://store.asroma.com',
    collections: ['kit-gara'],
    currency: 'EUR',
    http: { acceptLanguage: 'it-IT,it;q=0.9' },
  });
}
