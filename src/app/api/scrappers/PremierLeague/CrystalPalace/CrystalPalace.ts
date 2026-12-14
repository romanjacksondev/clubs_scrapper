// Crystal Palace FC official store (shop.cpfc.co.uk) — Shopify.
import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeCrystalPalace(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://shop.cpfc.co.uk',
    collections: ['26-27-kit'],
    currency: 'GBP',
    http: { acceptLanguage: 'en-GB,en;q=0.9' },
  });
}
