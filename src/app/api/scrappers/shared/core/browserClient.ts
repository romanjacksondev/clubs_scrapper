import type { Browser, BrowserContext, Page } from 'playwright';
import { DEFAULT_USER_AGENT } from './httpClient';

let sharedBrowser: Browser | null = null;

export interface BrowserContextOptions {
  locale?: string;
  timezoneId?: string;
  acceptLanguage?: string;
  userAgent?: string;
  blockHeavyAssets?: boolean;
}

export interface BrowserPageOptions extends BrowserContextOptions {
  waitUntil?: 'domcontentloaded' | 'load' | 'networkidle';
  timeoutMs?: number;
}

/**
 * Launch a Playwright Chromium instance configured for Linux servers / Docker / macOS.
 */
export async function launchBrowser(headless = true): Promise<Browser> {
  const { chromium } = await import('playwright');
  return chromium.launch({
    headless,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-blink-features=AutomationControlled',
    ],
  });
}

/**
 * Optional shared browser lifecycle for batch workers (avoids spawning a new
 * Chromium binary for every club while still isolating each club in its own BrowserContext).
 */
export async function initSharedBrowser(): Promise<Browser> {
  if (!sharedBrowser || !sharedBrowser.isConnected()) {
    sharedBrowser = await launchBrowser(true);
  }
  return sharedBrowser;
}

export async function closeSharedBrowser(): Promise<void> {
  if (sharedBrowser) {
    const b = sharedBrowser;
    sharedBrowser = null;
    await b.close().catch(() => {});
  }
}

export async function createStealthContext(
  browser: Browser,
  opts: BrowserContextOptions = {},
): Promise<BrowserContext> {
  const acceptLanguage = opts.acceptLanguage ?? 'en-US,en;q=0.9';
  const context = await browser.newContext({
    userAgent: opts.userAgent ?? DEFAULT_USER_AGENT,
    locale: opts.locale ?? 'en-US',
    timezoneId: opts.timezoneId ?? 'Europe/London',
    viewport: { width: 1280, height: 800 },
    extraHTTPHeaders: {
      'Accept-Language': acceptLanguage,
      Accept:
        'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
    },
  });

  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    delete (window as any).cdc_adoQpoasnfa76pfcZLmcfl_Array;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    delete (window as any).cdc_adoQpoasnfa76pfcZLmcfl_Promise;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    delete (window as any).cdc_adoQpoasnfa76pfcZLmcfl_Symbol;
  });

  if (opts.blockHeavyAssets) {
    await context.route('**/*', (route) => {
      const type = route.request().resourceType();
      if (type === 'media' || type === 'font') {
        return route.abort();
      }
      return route.continue();
    });
  }

  return context;
}

/**
 * Run a callback with a leak-proof Playwright Page.
 * Reuses the shared Browser if initialized by a worker; otherwise launches
 * and guarantees closing its own Browser + Context in `finally`.
 */
export async function withBrowserPage<T>(
  opts: BrowserContextOptions,
  fn: (page: Page, context: BrowserContext) => Promise<T>,
): Promise<T> {
  const ownsBrowser = !sharedBrowser || !sharedBrowser.isConnected();
  const browser = ownsBrowser ? await launchBrowser(true) : sharedBrowser!;
  let context: BrowserContext | null = null;

  try {
    context = await createStealthContext(browser, opts);
    const page = await context.newPage();
    return await fn(page, context);
  } finally {
    if (context) {
      await context.close().catch(() => {});
    }
    if (ownsBrowser) {
      await browser.close().catch(() => {});
    }
  }
}

/**
 * Convenience helper: navigate to a URL inside a leak-proof Playwright page.
 */
export async function withNavigatedPage<T>(
  url: string,
  opts: BrowserPageOptions,
  fn: (page: Page, context: BrowserContext) => Promise<T>,
): Promise<T> {
  return withBrowserPage(opts, async (page, context) => {
    await page.goto(url, {
      waitUntil: opts.waitUntil ?? 'domcontentloaded',
      timeout: opts.timeoutMs ?? 30_000,
    });
    return fn(page, context);
  });
}
