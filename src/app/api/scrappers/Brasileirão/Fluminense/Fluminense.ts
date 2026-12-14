// Fluminense FC official store (loja.fluminense.com.br) — VTEX.
import type { Product } from '../../shared/Product';
import { normalizeProducts } from '../../shared/core/parsers';
import { scrapeVtex } from '../../shared/vtexScraper';

const BASE_URL = 'https://loja.fluminense.com.br';

export default async function scrapeFluminense(): Promise<Product[]> {
  const results = await Promise.all([
    scrapeVtex({ baseUrl: BASE_URL, category: 'C:/107/112/', currency: 'BRL' }),
    scrapeVtex({ baseUrl: BASE_URL, category: 'C:/29/48/58/', currency: 'BRL' }),
    scrapeVtex({ baseUrl: BASE_URL, category: 'C:/29/49/50/', currency: 'BRL' }),
  ]);
  return normalizeProducts(results.flat(), 'BRL');
}
