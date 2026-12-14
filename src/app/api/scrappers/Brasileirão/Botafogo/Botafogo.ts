// Botafogo official store (store.botafogo.com.br) — VTEX full-text search.
import type { Product } from '../../shared/Product';
import { scrapeVtex } from '../../shared/vtexScraper';

export default function scrapeBotafogo(): Promise<Product[]> {
  return scrapeVtex({
    baseUrl: 'https://store.botafogo.com.br',
    searchTerm: 'camisa',
    currency: 'BRL',
  });
}
