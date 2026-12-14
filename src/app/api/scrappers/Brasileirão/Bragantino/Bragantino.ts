// Red Bull Bragantino official store (redbullshop.com.br) — VTEX path search.
import type { Product } from '../../shared/Product';
import { scrapeVtex } from '../../shared/vtexScraper';

export default function scrapeBragantino(): Promise<Product[]> {
  return scrapeVtex({
    baseUrl: 'https://www.redbullshop.com.br',
    searchPath: 'vestuario/camisas-de-futebol',
    currency: 'BRL',
  });
}
