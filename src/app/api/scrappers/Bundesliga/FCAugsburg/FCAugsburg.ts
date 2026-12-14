// FC Augsburg official store (shop.fcaugsburg.de).
import type { Product } from '../../shared/Product';
import { scrapeCatalog } from '../../shared/platforms/catalog';

const BASE_URL = 'https://shop.fcaugsburg.de';

export default function scrapeFCAugsburg(): Promise<Product[]> {
  return scrapeCatalog({
    baseUrl: BASE_URL,
    urls: [`${BASE_URL}/Trikots/categories/1?locale=de`],
    mode: 'http',
    currency: 'EUR',
    selectors: {
      card: 'a.pushDataLayerOnClick.item-link[data-name][data-price]',
      name: ':self',
      nameAttr: 'data-name',
      price: ':self',
      priceAttr: 'data-price',
      image: 'img',
    },
    http: { acceptLanguage: 'de-DE,de;q=0.9' },
  });
}
