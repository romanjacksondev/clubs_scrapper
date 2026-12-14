// CA Lanús official store (tiendagranate.clublanus.com) — WooCommerce Store API.
import type { Product } from '../../shared/Product';
import { scrapeWooCommerceStore } from '../../shared/platforms/woocommerce';

export default function scrapeLanús(): Promise<Product[]> {
  return scrapeWooCommerceStore({
    baseUrl: 'https://tiendagranate.clublanus.com',
    currency: 'ARS',
    productPathPrefix: '/producto',
    http: { acceptLanguage: 'es-AR,es;q=0.9' },
  });
}
