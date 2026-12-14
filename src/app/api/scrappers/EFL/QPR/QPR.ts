// Queens Park Rangers official store (shop.qpr.co.uk) — Shopify.
import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeQPR(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://shop.qpr.co.uk',
    collections: ['kit', 'home-kit', 'away-kit', '3rd-kit', 'goalkeeper-kit'],
    currency: 'GBP',
    http: { acceptLanguage: 'en-GB,en;q=0.9' },
  });
}
