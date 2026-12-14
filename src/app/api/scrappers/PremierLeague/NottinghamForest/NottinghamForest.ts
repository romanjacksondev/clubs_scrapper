import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeNottinghamForest(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://shop.nottinghamforest.co.uk',
    collections: ['kits', 'kit-training-wear-sale', 'training'],
    currency: 'GBP',
    queryParams: { country: 'GB' },
    http: { acceptLanguage: 'en-GB,en;q=0.9' },
  });
}
