// River Plate official store (tiendariver.com) — VTEX catalog API.
import type { Product } from '../../shared/Product';
import { scrapeVtex } from '../../shared/vtexScraper';

export default function scrapeRiverPlate(): Promise<Product[]> {
  return scrapeVtex({
    baseUrl: 'https://www.tiendariver.com',
    category: 'C:/87/',
    currency: 'ARS',
    acceptLanguage: 'es-AR,es;q=0.9',
  });
}
