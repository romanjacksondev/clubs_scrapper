import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeUnionBerlin(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://fanartikel.union-zeughaus.de',
    collections: ['trikots-co'],
    currency: 'EUR',
    http: { acceptLanguage: 'de-DE,de;q=0.9' },
  });
}
