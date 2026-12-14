// Hellas Verona official store (store.hellasverona.it) — Shopify.
import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeHellasVerona(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://store.hellasverona.it',
    collections: [
      'kit-2026-2027',
      'kit-home-2026-27',
      'kit-away-2026-27',
      'kit-third-2026-27',
      'goalkeeper-kit-2026-27',
    ],
    currency: 'EUR',
    http: { acceptLanguage: 'it-IT,it;q=0.9' },
  });
}
