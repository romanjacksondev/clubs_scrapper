// Sporting CP official store (lojaverde.sporting.pt) — Shopify.
import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeSportingCP(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://lojaverde.sporting.pt',
    collections: ['equipamentos'],
    currency: 'EUR',
    http: { acceptLanguage: 'pt-PT,pt;q=0.9' },
  });
}
