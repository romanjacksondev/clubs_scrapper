import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeNEC(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://necfanshop.nl',
    currency: 'EUR',
    http: { acceptLanguage: 'nl-NL,nl;q=0.9' },
  });
}
