// Genoa CFC official store (genoacfc.it) — WooCommerce Store API.
// Category 371 = kit-gara-2026-27.
import type { Product } from '../../shared/Product';
import { scrapeWooCommerceStore } from '../../shared/platforms/woocommerce';

export default function scrapeGenoa(): Promise<Product[]> {
  return scrapeWooCommerceStore({
    baseUrl: 'https://genoacfc.it',
    category: 371,
    currency: 'EUR',
    http: { acceptLanguage: 'it-IT,it;q=0.9' },
  });
}
