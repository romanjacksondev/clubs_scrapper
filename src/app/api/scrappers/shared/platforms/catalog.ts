import * as cheerio from 'cheerio';
import type { Product } from '../Product';
import { type BrowserContextOptions, withBrowserPage } from '../core/browserClient';
import { fetchHtml, type HttpRequestOptions } from '../core/httpClient';
import { normalizeProducts, parsePrice, resolveUrl } from '../core/parsers';

export interface CatalogSelectors {
  /** Selector for each product card container */
  card: string;
  /** Selector inside card for product title (`:self` reads the card itself; defaults to link) */
  name?: string;
  /** Selector inside card for price text (`:self` reads the card itself) */
  price: string;
  /** Selector inside card for anchor tag (defaults to card itself if it's an `a`, else `a`) */
  link?: string;
  /** Selector inside card for image element (defaults to `img`) */
  image?: string;
  /** Optional attribute to read name from (e.g. `aria-label`, `title`) */
  nameAttr?: string;
  /** Optional attribute to read price from (e.g. `content`, `data-price`) */
  priceAttr?: string;
  /** Optional regex to extract price substring before parsePrice (e.g. /£\s*([\d,.]+)/) */
  priceRegex?: RegExp;
}

export const CATALOG_PRESETS = {
  prestashop: {
    card: 'article.product-miniature, .product-miniature',
    name: '.product-title a, h2 a, h3 a',
    price: '.product-price-and-shipping .price, .product-price-and-shipping .product-price, .product-price, .price',
    link: '.product-title a, h2 a, h3 a, a.thumbnail, a',
    image: 'img',
  },
  magento: {
    card: '.product-item, li.item.product, .product-item-info',
    name: '.product-item-name a, a.product-item-link',
    price: '[data-price-type="finalPrice"] .price, .price-wrapper .price, .price-box .price, .price',
    link: '.product-item-name a, a.product-item-link',
    image: 'img.product-image-photo, img',
  },
  tiendanube: {
    card: '.js-item-product, .item-product, .product-item',
    name: '.js-item-name, .item-name, .product-name',
    price: '.js-price-display, .item-price, .price',
    link: 'a.item-link, a[href*="/productos/"], a',
    image: 'img.js-item-image, img',
  },
  shopware: {
    card: '.product-box, .card.product-box, .product--box',
    name: '.product-name, .product--title',
    price: '.product-price, .price--default',
    link: 'a.product-name, a.product-image-link, a.product--title, a',
    image: 'img.product-image, img',
  },
  woocommerce: {
    card: 'li.product, .product-grid-item, .product-small',
    name: '.woocommerce-loop-product__title, .wd-entities-title a, .name a, h2, h3',
    price: '.price ins .amount, .price .amount, .price',
    link: 'a.woocommerce-LoopProduct-link, .wd-entities-title a, .name a, a',
    image: 'img',
  },
} as const satisfies Record<string, CatalogSelectors>;

export interface CatalogScraperConfig {
  /** One or more listing URLs to scrape */
  urls: string[];
  baseUrl: string;
  currency: string;
  mode?: 'http' | 'browser';
  selectors: CatalogSelectors;
  http?: HttpRequestOptions;
  browser?: BrowserContextOptions & {
    waitUntil?: 'domcontentloaded' | 'load' | 'networkidle';
    waitForSelector?: string;
    cookieButton?: string;
    extraWaitMs?: number;
    scrollToBottom?: boolean;
    timeoutMs?: number;
  };
  /** Optional filter applied to normalized products */
  filter?: (product: Product) => boolean;
}

function pickImageFromElement(
  $: cheerio.CheerioAPI,
  $card: ReturnType<cheerio.CheerioAPI>,
  imageSelector: string,
  baseUrl: string,
): string | null {
  const $img = $card.find(imageSelector).first();
  if (!$img.length) return null;

  const attrs = ['data-src', 'data-original', 'data-lazy-src', 'data-srcset', 'srcset', 'src'];
  for (const attr of attrs) {
    const raw = $img.attr(attr);
    if (!raw) continue;
    // For srcset, take the first URL token before whitespace
    const candidate = attr.includes('srcset') ? raw.split(',')[0]?.trim().split(/\s+/)[0] : raw;
    const resolved = resolveUrl(candidate, baseUrl);
    if (resolved) return resolved;
  }
  return null;
}

export function extractCatalogFromHtml(
  html: string,
  config: Pick<CatalogScraperConfig, 'baseUrl' | 'currency' | 'selectors' | 'filter'>,
): Product[] {
  const $ = cheerio.load(html);
  const { selectors, baseUrl, currency } = config;
  const rawItems: Array<Partial<Product>> = [];

  $(selectors.card).each((_, el) => {
    const $card = $(el);
    const $link = selectors.link
      ? $card.find(selectors.link).first()
      : $card.is('a')
        ? $card
        : $card.find('a').first();

    const href = $link.attr('href');
    const productUrl = resolveUrl(href, baseUrl);
    if (!productUrl) return;

    const $nameEl =
      selectors.name === ':self'
        ? $card
        : selectors.name
          ? $card.find(selectors.name).first()
          : $link;
    const name = selectors.nameAttr
      ? ($nameEl.attr(selectors.nameAttr) ?? $nameEl.text())
      : $nameEl.text();

    const $priceEl = selectors.price === ':self' ? $card : $card.find(selectors.price).first();
    const rawPriceText = selectors.priceAttr
      ? ($priceEl.attr(selectors.priceAttr) ?? $priceEl.text())
      : $priceEl.text();
    const priceInput = selectors.priceRegex
      ? (rawPriceText.match(selectors.priceRegex)?.[1] ?? '')
      : rawPriceText;
    const price = parsePrice(priceInput);
    if (price === null) return;

    const imageUrl = pickImageFromElement($, $card, selectors.image ?? 'img', baseUrl);

    rawItems.push({ name, productUrl, price, currency, imageUrl });
  });

  const normalized = normalizeProducts(rawItems, currency);
  return config.filter ? normalized.filter(config.filter) : normalized;
}

/**
 * Universal HTML/DOM catalog scraper supporting both lightweight HTTP+Cheerio
 * (`mode: 'http'`) and Playwright rendering (`mode: 'browser'`) with one config.
 */
export async function scrapeCatalog(config: CatalogScraperConfig): Promise<Product[]> {
  const mode = config.mode ?? 'http';
  const collected: Product[] = [];

  if (mode === 'http') {
    for (const url of config.urls) {
      try {
        const html = await fetchHtml(url, config.http);
        collected.push(...extractCatalogFromHtml(html, config));
      } catch (err) {
        console.error(`[scrapeCatalog:http] failed for ${url}:`, err);
      }
    }
    return normalizeProducts(collected, config.currency);
  }

  const bOpts = config.browser ?? {};
  try {
    await withBrowserPage(bOpts, async (page) => {
      for (const url of config.urls) {
        try {
          await page.goto(url, {
            waitUntil: bOpts.waitUntil ?? 'domcontentloaded',
            timeout: bOpts.timeoutMs ?? 35_000,
          });

          if (bOpts.cookieButton) {
            const btn = page.locator(bOpts.cookieButton).first();
            if (await btn.isVisible({ timeout: 2_500 }).catch(() => false)) {
              await btn.click().catch(() => {});
            }
          }

          if (bOpts.waitForSelector) {
            await page.waitForSelector(bOpts.waitForSelector, { timeout: 12_000 }).catch(() => {});
          }

          if (bOpts.scrollToBottom) {
            await page.evaluate(async () => {
              window.scrollTo(0, document.body.scrollHeight);
            });
            await page.waitForTimeout(1_000);
          }

          if (bOpts.extraWaitMs) {
            await page.waitForTimeout(bOpts.extraWaitMs);
          }

          const html = await page.content();
          collected.push(...extractCatalogFromHtml(html, config));
        } catch (err) {
          console.error(`[scrapeCatalog:browser] failed for ${url}:`, err);
        }
      }
    });
  } catch (err) {
    console.error(`[scrapeCatalog:browser] session failed for ${config.baseUrl}:`, err);
  }

  return normalizeProducts(collected, config.currency);
}
