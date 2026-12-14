import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeFeyenoord(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://fanshop.feyenoord.nl',
    currency: 'EUR',
    http: { acceptLanguage: 'nl-NL,nl;q=0.9' },
    filter: (p) => p.product_type === 'Shirts',
  });
}
