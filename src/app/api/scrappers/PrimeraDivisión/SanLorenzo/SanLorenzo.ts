// San Lorenzo official store (soycuervo.com) — VTEX full-text search.
import type { Product } from '../../shared/Product';
import { scrapeVtex } from '../../shared/vtexScraper';

export default function scrapeSanLorenzo(): Promise<Product[]> {
  return scrapeVtex({
    baseUrl: 'https://www.soycuervo.com',
    searchTerm: 'camiseta',
    currency: 'ARS',
    acceptLanguage: 'es-AR,es;q=0.9',
  });
}
