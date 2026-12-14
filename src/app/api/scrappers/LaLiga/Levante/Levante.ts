import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeLevante(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://tienda.levanteud.com',
    collections: ['equipacions'],
    currency: 'EUR',
    http: { acceptLanguage: 'es-ES,es;q=0.9' },
  });
}
