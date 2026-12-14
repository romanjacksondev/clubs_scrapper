import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeAtlasFC(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://shop.atlasfc.com.mx',
    collections: ['jersey'],
    currency: 'MXN',
    http: { acceptLanguage: 'es-MX,es;q=0.9' },
  });
}
