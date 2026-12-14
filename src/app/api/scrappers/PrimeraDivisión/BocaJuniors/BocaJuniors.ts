// Boca Juniors official store (bocashop.com.ar) — VTEX catalog API.
// Category C:/32/ corresponds to "Kit de Juego".
import type { Product } from '../../shared/Product';
import { scrapeVtex } from '../../shared/vtexScraper';

export default function scrapeBocaJuniors(): Promise<Product[]> {
  return scrapeVtex({
    baseUrl: 'https://www.bocashop.com.ar',
    category: 'C:/32/',
    currency: 'ARS',
    acceptLanguage: 'es-AR,es;q=0.9',
  });
}
