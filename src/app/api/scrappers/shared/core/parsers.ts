import type { Product } from '../Product';

/**
 * Parse a price from either a number or a localized string:
 * - "£65.00", "$1,299.99" (dot decimal, comma thousands)
 * - "89,99 €", "1.299,99", "R$ 349,90" (comma decimal, dot thousands)
 * - "ARS $129.999" (dot thousands, no decimals — 3 trailing digits)
 * - "2590" (plain integer)
 */
export function parsePrice(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? raw : null;
  }
  if (typeof raw !== 'string') return null;

  // Strip currency symbols and keep first numeric token containing digits/dots/commas
  const match = raw.replace(/\u00a0/g, ' ').match(/\d[\d.,\s]*\d|\d+/);
  if (!match) return null;

  const token = match[0].replace(/\s+/g, '');
  const lastComma = token.lastIndexOf(',');
  const lastDot = token.lastIndexOf('.');

  let normalized: string;
  if (lastComma !== -1 && lastDot !== -1) {
    // Whichever separator appears last is the decimal separator
    if (lastComma > lastDot) {
      normalized = token.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = token.replace(/,/g, '');
    }
  } else if (lastComma !== -1) {
    const decimals = token.length - lastComma - 1;
    // 1–2 digits after comma -> decimal; 3 digits -> thousands separator
    normalized = decimals === 3 ? token.replace(/,/g, '') : token.replace(',', '.');
  } else if (lastDot !== -1) {
    const dots = (token.match(/\./g) ?? []).length;
    const decimals = token.length - lastDot - 1;
    // Multiple dots (e.g. 1.299.000) or single dot with 3 trailing digits & >=2 leading digits (e.g. 129.999)
    if (dots > 1 || (decimals === 3 && lastDot >= 2)) {
      normalized = token.replace(/\./g, '');
    } else {
      normalized = token;
    }
  } else {
    normalized = token;
  }

  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Resolve a relative, protocol-relative, or absolute URL cleanly against an optional baseUrl.
 */
export function resolveUrl(raw: unknown, baseUrl?: string): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('javascript:')) return null;

  if (trimmed.startsWith('//')) {
    return `https:${trimmed}`;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (!baseUrl) return null;

  try {
    const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
    return new URL(trimmed, normalizedBase).toString();
  } catch {
    return null;
  }
}

/**
 * Validate, normalize, and deduplicate scraped products by lowercase name.
 * If a duplicate name appears later with an imageUrl while the first lacked one,
 * the imageUrl is backfilled.
 */
export function normalizeProducts(
  items: ReadonlyArray<Partial<Product> | null | undefined>,
  defaultCurrency = 'USD',
): Product[] {
  const byName = new Map<string, Product>();

  for (const item of items) {
    if (!item) continue;
    const name = typeof item.name === 'string' ? item.name.replace(/\s+/g, ' ').trim() : '';
    const productUrl = typeof item.productUrl === 'string' ? item.productUrl.trim() : '';
    const price = parsePrice(item.price);
    const currency =
      typeof item.currency === 'string' && item.currency.trim()
        ? item.currency.trim().toUpperCase()
        : defaultCurrency;
    const imageUrl =
      typeof item.imageUrl === 'string' && item.imageUrl.trim() ? item.imageUrl.trim() : null;

    if (!name || !productUrl || !/^https?:\/\//i.test(productUrl) || price === null) {
      continue;
    }

    const key = name.toLowerCase();
    const existing = byName.get(key);
    if (!existing) {
      byName.set(key, { name, price, currency, productUrl, imageUrl });
    } else if (!existing.imageUrl && imageUrl) {
      existing.imageUrl = imageUrl;
    }
  }

  return Array.from(byName.values());
}
