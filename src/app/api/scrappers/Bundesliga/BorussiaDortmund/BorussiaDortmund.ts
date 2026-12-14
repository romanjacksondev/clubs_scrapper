// Borussia Dortmund official store (shop.bvb.de) — Shopify.
import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeBorussiaDortmund(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://shop.bvb.de',
    collections: ['trikots'],
    currency: 'EUR',
    http: { acceptLanguage: 'de-DE,de;q=0.9' },
  });
}
