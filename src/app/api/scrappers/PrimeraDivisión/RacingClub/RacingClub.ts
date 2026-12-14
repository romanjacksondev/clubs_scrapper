// Racing Club de Avellaneda official store (locademia.racingclub.com.ar).
// Uses HTTP+Cheerio first and falls back to Playwright when blocked (e.g. datacenter IPs).
import type { Product } from '../../shared/Product';
import { type CatalogScraperConfig, scrapeCatalog } from '../../shared/platforms/catalog';

const BASE_URL = 'https://locademia.racingclub.com.ar';

const CONFIG: Omit<CatalogScraperConfig, 'mode'> = {
  baseUrl: BASE_URL,
  urls: [`${BASE_URL}/tienda/nike/match`, `${BASE_URL}/tienda/nike/stadium`],
  currency: 'ARS',
  selectors: {
    card: 'article.PRODUCT_BOX:not(:has(.price_wrapper.nonavailable))',
    name: '[itemprop="name"]',
    price: 'div.price span',
    link: 'a.price_wrapper[href]',
    image: 'img',
  },
  http: { acceptLanguage: 'es-AR,es;q=0.9', retries: 1 },
  browser: {
    locale: 'es-AR',
    acceptLanguage: 'es-AR,es;q=0.9',
    waitForSelector: 'article.PRODUCT_BOX',
  },
};

export default async function scrapeRacingClub(): Promise<Product[]> {
  const httpProducts = await scrapeCatalog({ ...CONFIG, mode: 'http' });
  if (httpProducts.length > 0) return httpProducts;
  return scrapeCatalog({ ...CONFIG, mode: 'browser' });
}
