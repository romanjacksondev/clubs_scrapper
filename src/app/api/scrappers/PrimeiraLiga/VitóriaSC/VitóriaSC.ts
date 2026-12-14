// Vitória SC official store (loja.vitoriasc.pt) — WooCommerce.
import type { Product } from '../../shared/Product';
import { CATALOG_PRESETS, scrapeCatalog } from '../../shared/platforms/catalog';

const BASE_URL = 'https://loja.vitoriasc.pt';

export default function scrapeVitoriaSC(): Promise<Product[]> {
  return scrapeCatalog({
    baseUrl: BASE_URL,
    urls: [`${BASE_URL}/product-category/equipamentos/`],
    mode: 'http',
    currency: 'EUR',
    selectors: CATALOG_PRESETS.woocommerce,
    http: { acceptLanguage: 'pt-PT,pt;q=0.9' },
  });
}
