import { Product } from '../../shared/Product';
import { withBrowserPage } from '../../shared/core/browserClient';
import { normalizeProducts, parsePrice, resolveUrl } from '../../shared/core/parsers';

const BASE_URL = 'https://shop.avfc.co.uk';

// Aston Villa shop runs on Fanatics. Navigating from www.avfc.co.uk first sets a
// referral session before visiting /en/kits/, which fires /api/product-data.
export default async function scrapeAstonVilla(): Promise<Product[]> {
  try {
    return await withBrowserPage({}, async (page) => {
      await page.goto('https://www.avfc.co.uk/', { waitUntil: 'domcontentloaded', timeout: 20_000 });

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let productData: any = null;
      page.on('response', async (resp) => {
        if (resp.url().includes('product-data') && !productData) {
          try {
            productData = await resp.json();
          } catch {
            // ignore non-JSON responses
          }
        }
      });

      await page.goto(`${BASE_URL}/en/kits/`, { waitUntil: 'networkidle', timeout: 50_000 });

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const items: any[] = productData?.search?.products ?? [];
      return normalizeProducts(
        items.map((p) => ({
          name: p.title,
          productUrl: resolveUrl(p.url, BASE_URL) ?? '',
          price:
            parsePrice(
              p.price?.clearance?.money?.userCurrencyValue ??
                p.price?.sale?.money?.userCurrencyValue ??
                p.price?.regular?.money?.userCurrencyValue,
            ) ?? 0,
          imageUrl: resolveUrl(p.image?.url ?? p.imageUrl, BASE_URL),
          currency: 'GBP',
        })),
        'GBP',
      );
    });
  } catch (e) {
    console.error('Error in scrapeAstonVilla:', e);
    return [];
  }
}
