// Watford FC official store (www.thehornetsshop.co.uk) — JonasSports.
import type { Product } from '../../shared/Product';
import { scrapeJonasShop } from '../../shared/jonasShopScraper';

export default async function scrapeWatfordFC(): Promise<Product[]> {
  try {
    return await scrapeJonasShop(
      'https://www.thehornetsshop.co.uk',
      '/kit/home-kit/',
      149,
      'GBP',
      '',
      { websalesBrch: '300', listingType: '235' },
    );
  } catch (e) {
    console.error('Error in scrapeWatfordFC:', e);
    return [];
  }
}
