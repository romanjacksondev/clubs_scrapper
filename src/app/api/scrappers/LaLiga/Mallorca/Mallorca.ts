import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeMallorca(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://tienda.rcdmallorca.es',
    collections: ['equipaciones'],
    currency: 'EUR',
    http: { acceptLanguage: 'es-ES,es;q=0.9' },
  });
}
