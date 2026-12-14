import type { Product } from '../../shared/Product';
import { scrapeShopifyStore } from '../../shared/platforms/shopify';

export default function scrapeMarseille(): Promise<Product[]> {
  return scrapeShopifyStore({
    baseUrl: 'https://boutique.om.fr',
    collections: ['domicile-flocage', 'exterieur-flocage'],
    currency: 'EUR',
    http: { acceptLanguage: 'fr-FR,fr;q=0.9' },
  });
}
