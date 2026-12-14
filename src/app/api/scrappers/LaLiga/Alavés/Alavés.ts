// Deportivo Alavés official store (baskoniaalavesstore.com) — Shopify.
import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeAlaves(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://www.baskoniaalavesstore.com',
    collections: ['deportivo-alaves-equipaciones'],
    currency: 'EUR',
    http: { acceptLanguage: 'es-ES,es;q=0.9' },
  });
}
