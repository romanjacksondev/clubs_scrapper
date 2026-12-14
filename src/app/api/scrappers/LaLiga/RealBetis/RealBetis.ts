// Real Betis Balompié official store (shop.realbetisbalompie.es) — Shopify.
import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeRealBetis(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://shop.realbetisbalompie.es',
    collections: ['equipaciones-real-betis', 'equipacion-portero-hombre-real-betis'],
    currency: 'EUR',
    http: { acceptLanguage: 'es-ES,es;q=0.9' },
  });
}
