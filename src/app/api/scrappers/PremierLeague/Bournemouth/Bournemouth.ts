// AFC Bournemouth official store (superstore.afcb.co.uk) — Shopify.
import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeBournemouth(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://superstore.afcb.co.uk',
    collections: [
      'home-kit',
      'away-kit',
      'european-kit',
      'adults-home-goalkeeper',
      'adults-away-goalkeeper',
      'adults-third-goalkeeper',
    ],
    currency: 'GBP',
    http: { acceptLanguage: 'en-GB,en;q=0.9' },
  });
}
