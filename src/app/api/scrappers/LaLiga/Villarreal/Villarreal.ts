import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeVillarreal(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://shop.villarrealcf.es',
    collections: ['equipaciones'],
    currency: 'EUR',
    http: { acceptLanguage: 'es-ES,es;q=0.9' },
  });
}
