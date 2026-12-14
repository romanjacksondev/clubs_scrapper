// Elche CF official store (tienda.elchecf.es) — WooCommerce Store API.
import type { Product } from '../../shared/Product';
import { scrapeWooCommerceStore } from '../../shared/platforms/woocommerce';

export default function scrapeElche(): Promise<Product[]> {
  return scrapeWooCommerceStore({
    baseUrl: 'https://tienda.elchecf.es',
    category: 'equipaciones',
    currency: 'EUR',
    http: { acceptLanguage: 'es-ES,es;q=0.9' },
  });
}
