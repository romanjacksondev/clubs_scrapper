// Cardiff City FC official store (www.cardiffcityfcstore.com) — JonasSports.
import type { Product } from '../../shared/Product';
import { scrapeJonasShop } from '../../shared/jonasShopScraper';

export default async function scrapeCardiffCity(): Promise<Product[]> {
  try {
    return await scrapeJonasShop(
      'https://www.cardiffcityfcstore.com',
      '/kit/home-kit/',
      100,
      'GBP',
    );
  } catch (e) {
    console.error('Error in scrapeCardiffCity:', e);
    return [];
  }
}
