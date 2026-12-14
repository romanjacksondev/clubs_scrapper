// Girona FC official store (botiga.gironafc.cat) — Shopify.
import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeGirona(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://botiga.gironafc.cat',
    collections: [
      'equipacions',
      'primera-equipacio',
      'segona-equipacio',
      'tercera-equipacio',
      'equipacio-porter',
    ],
    currency: 'EUR',
    http: { acceptLanguage: 'es-ES,es;q=0.9' },
  });
}
