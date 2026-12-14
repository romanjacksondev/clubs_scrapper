// SC Braga official store (store.scbraga.pt) — Shopify.
import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeBraga(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://store.scbraga.pt',
    collections: ['camisolas-jogo', 'equipamentos-e-kits'],
    currency: 'EUR',
    http: { acceptLanguage: 'pt-PT,pt;q=0.9' },
  });
}
