import { Browser, BrowserContext, Page } from 'playwright';
import { createStealthContext, launchBrowser } from './core/browserClient';

export async function launchPlaywright(headless = true): Promise<Browser> {
  return launchBrowser(headless);
}

export async function newStealthContext(browser: Browser): Promise<BrowserContext> {
  return createStealthContext(browser);
}

export async function openPage(
  context: BrowserContext,
  url: string,
  opts: { waitUntil?: 'domcontentloaded' | 'load' | 'networkidle'; timeout?: number } = {},
): Promise<Page> {
  const page = await context.newPage();
  await page.goto(url, {
    waitUntil: opts.waitUntil ?? 'domcontentloaded',
    timeout: opts.timeout ?? 30000,
  });
  return page;
}

/**
 * Convenience: open a browser + context + page, navigate, and return all three.
 * Caller is responsible for closing browser when done.
 */
export async function launchAndNavigate(
  url: string,
  opts: { waitUntil?: 'domcontentloaded' | 'load' | 'networkidle'; timeout?: number } = {},
): Promise<{ browser: Browser; context: BrowserContext; page: Page }> {
  const browser = await launchPlaywright();
  const context = await newStealthContext(browser);
  const page = await openPage(context, url, opts);
  return { browser, context, page };
}
