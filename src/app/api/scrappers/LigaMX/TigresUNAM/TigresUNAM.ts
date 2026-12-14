import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeTigresUNAM(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://tigretienda.com',
    collections: ['playera'],
    currency: 'MXN',
    http: { acceptLanguage: 'es-MX,es;q=0.9' },
  });
}
