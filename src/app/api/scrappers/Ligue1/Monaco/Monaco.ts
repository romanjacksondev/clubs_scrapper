import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeMonaco(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://shop.asmonaco.com',
    collections: ['kits'],
    currency: 'EUR',
    http: { acceptLanguage: 'fr-FR,fr;q=0.9' },
  });
}
