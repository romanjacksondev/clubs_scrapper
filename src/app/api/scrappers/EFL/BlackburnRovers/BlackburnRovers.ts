// Blackburn Rovers official store (www.roverstore.co.uk) — JonasSports.
import type { Product } from '../../shared/Product';
import { scrapeJonasShop } from '../../shared/jonasShopScraper';

export default async function scrapeBlackburnRovers(): Promise<Product[]> {
  try {
    return await scrapeJonasShop(
      'https://www.roverstore.co.uk',
      '/kit/2627-home-kit/',
      167,
      'GBP',
      '',
      { websalesBrch: '301', listingType: '234' },
    );
  } catch (e) {
    console.error('Error in scrapeBlackburnRovers:', e);
    return [];
  }
}
