// Wrexham AFC official store (shop.wrexhamafc.co.uk) — Shopify.
import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeWrexhamAFC(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://shop.wrexhamafc.co.uk',
    collections: ['26-27-home-kit', '26-27-away-kit', '26-27-third-kit', '26-27-goalkeeper-kit'],
    currency: 'GBP',
    http: { acceptLanguage: 'en-GB,en;q=0.9' },
  });
}
