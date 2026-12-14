// Rio Ave FC official store (rioavefc.pt/produtos/equipamentos/) — WooCommerce.
import type { Product } from '../../shared/Product';
import { CATALOG_PRESETS, scrapeCatalog } from '../../shared/platforms/catalog';

const BASE_URL = 'https://rioavefc.pt';

export default function scrapeRioAve(): Promise<Product[]> {
  return scrapeCatalog({
    baseUrl: BASE_URL,
    urls: [`${BASE_URL}/produtos/equipamentos/`],
    mode: 'http',
    currency: 'EUR',
    selectors: CATALOG_PRESETS.woocommerce,
    http: { acceptLanguage: 'pt-PT,pt;q=0.9' },
  });
}
