import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeAthleticBilbao(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://shop.athletic-club.eus',
    collections: ['kits'],
    currency: 'EUR',
    http: { acceptLanguage: 'es-ES,es;q=0.9' },
  });
}
