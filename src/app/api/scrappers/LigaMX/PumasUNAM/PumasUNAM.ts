import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapePumasUNAM(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://tiendapumas.com',
    collections: ['jerseys'],
    currency: 'MXN',
    http: { acceptLanguage: 'es-MX,es;q=0.9' },
  });
}
