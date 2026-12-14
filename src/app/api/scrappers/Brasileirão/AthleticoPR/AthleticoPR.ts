// Athletico Paranaense official store (loja.athletico.com.br) — VTEX.
import type { Product } from '../../shared/Product';
import { normalizeProducts } from '../../shared/core/parsers';
import { scrapeVtex } from '../../shared/vtexScraper';

const BASE_URL = 'https://loja.athletico.com.br';

export default async function scrapeAthleticoPR(): Promise<Product[]> {
  const results = await Promise.all([
    scrapeVtex({ baseUrl: BASE_URL, category: 'C:/3/4/', currency: 'BRL' }),
    scrapeVtex({ baseUrl: BASE_URL, category: 'C:/5/13/', currency: 'BRL' }),
  ]);
  return normalizeProducts(results.flat(), 'BRL');
}
