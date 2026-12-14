import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeFCTwente(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://shop.fctwente.nl',
    currency: 'EUR',
    http: { acceptLanguage: 'nl-NL,nl;q=0.9' },
  });
}
