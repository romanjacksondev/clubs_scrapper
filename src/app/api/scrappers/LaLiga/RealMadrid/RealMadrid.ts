import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeRealMadrid(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://shop.realmadrid.com',
    collections: ['jerseys-kits'],
    currency: 'EUR',
    http: { acceptLanguage: 'es-ES,es;q=0.9' },
  });
}
