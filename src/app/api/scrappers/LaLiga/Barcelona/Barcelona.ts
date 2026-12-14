import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeBarcelona(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://store.fcbarcelona.com',
    collections: ['kits'],
    currency: 'EUR',
    http: { acceptLanguage: 'es-ES,es;q=0.9' },
  });
}
