// Charlton Athletic official store (clubshop.cafc.co.uk) — Shopify.
import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeCharltonAthletic(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://clubshop.cafc.co.uk',
    collections: ['all-kit', 'all-kits-shirts'],
    currency: 'GBP',
    http: { acceptLanguage: 'en-GB,en;q=0.9' },
  });
}
