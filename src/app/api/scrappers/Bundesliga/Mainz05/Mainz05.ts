// 1. FSV Mainz 05 official store (shop.mainz05.de) — Shopware 6.
import type { Product } from '../../shared/Product';
import { scrapeCatalog } from '../../shared/platforms/catalog';

const BASE_URL = 'https://shop.mainz05.de';

export default function scrapeMainz05(): Promise<Product[]> {
  return scrapeCatalog({
    baseUrl: BASE_URL,
    urls: [`${BASE_URL}/Trikots/`],
    mode: 'http',
    currency: 'EUR',
    selectors: {
      card: '.mz05-product-card',
      name: 'a.mz05-product-card__name',
      link: 'a.mz05-product-card__name',
      price: '.mz05-product-card__price',
      image: 'img',
    },
    http: { acceptLanguage: 'de-DE,de;q=0.9' },
  });
}
