import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeFCJuarez(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://bravotienda.com',
    collections: ['jersey-25-26'],
    currency: 'MXN',
    http: { acceptLanguage: 'es-MX,es;q=0.9' },
  });
}
