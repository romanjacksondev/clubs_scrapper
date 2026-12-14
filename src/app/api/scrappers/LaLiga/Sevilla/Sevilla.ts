// Sevilla FC official store (shop.sevillafc.es) — Shopify.
import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeSevilla(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://shop.sevillafc.es',
    collections: ['1-equipacion', '2-equipacion', '3-equipacion', 'adidas-26-27'],
    currency: 'EUR',
    http: { acceptLanguage: 'es-ES,es;q=0.9' },
  });
}
