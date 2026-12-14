// Getafe CF official store (tienda.getafecf.com) — Shopify.
import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeGetafe(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://tienda.getafecf.com',
    collections: ['equipaciones'],
    currency: 'EUR',
    http: { acceptLanguage: 'es-ES,es;q=0.9' },
  });
}
