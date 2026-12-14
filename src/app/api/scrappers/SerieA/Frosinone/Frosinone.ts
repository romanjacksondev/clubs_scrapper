// Frosinone Calcio official store (store.frosinonecalcio.com) — Shopify.
import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeFrosinone(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://store.frosinonecalcio.com',
    collections: [
      'kit-gara-26-27',
      'kit-gara-home-26-27',
      'kit-gara-away-26-27',
      'kit-gara-third-26-27',
      'kit-goalkeeper-26-27',
    ],
    currency: 'EUR',
    http: { acceptLanguage: 'it-IT,it;q=0.9' },
  });
}
