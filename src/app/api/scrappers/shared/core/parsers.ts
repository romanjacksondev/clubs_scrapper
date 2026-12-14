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

export const CANONICAL_SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL'] as const;

const SIZE_ORDER = new Map<string, number>(CANONICAL_SIZES.map((s, idx) => [s, idx]));

const EXACT_SIZE_MAP: Record<string, string> = {
  // Standard & English
  '2XS': 'XS',
  XXS: 'XS',
  XS: 'XS',
  'X-SMALL': 'XS',
  'EXTRA SMALL': 'XS',
  S: 'S',
  SM: 'S',
  SMALL: 'S',
  M: 'M',
  MD: 'M',
  MED: 'M',
  MEDIUM: 'M',
  MEDIANO: 'M',
  L: 'L',
  LG: 'L',
  LARGE: 'L',
  GRANDE: 'L',
  XL: 'XL',
  'X-LARGE': 'XL',
  'EXTRA LARGE': 'XL',
  '1XL': 'XL',
  XXL: '2XL',
  '2XL': '2XL',
  'XX-LARGE': '2XL',
  '2X': '2XL',
  XXXL: '3XL',
  '3XL': '3XL',
  'XXX-LARGE': '3XL',
  '3X': '3XL',
  XXXXL: '4XL',
  '4XL': '4XL',
  '4X': '4XL',
  // Brazilian Portuguese (PP / P / M / G / GG / XG / XGG / EG / EGG / 2GG / 3GG)
  PP: 'XS',
  P: 'S',
  G: 'L',
  GG: 'XL',
  XG: '2XL',
  EG: '2XL',
  XGG: '2XL',
  EGG: '2XL',
  '2GG': '2XL',
  G1: '2XL',
  XXG: '3XL',
  '3GG': '3XL',
  G2: '3XL',
  G3: '4XL',
  // Spanish
  CH: 'S',
  CHICO: 'S',
  GR: 'L',
};

const YOUTH_OR_NON_ADULT_SIZE_REGEX =
  /\b(?:YOUTH|JUNIOR|JR|KIDS?|CHILD|BABY|INFANT|TODDLER|MINI|YS|YM|YL|YXL|JS|JM|JL|JXL|\d{1,2}\s*[-/]\s*\d{1,2}\s*(?:Y|M|A|YRS?|YEARS?|ANOS?|MONTHS?)|\d{1,2}Y|\d{2,3}\s*CM)\b/i;

/**
 * Normalize a raw variant/option label into a canonical adult clothing size (XS..4XL).
 * Returns null for non-size labels (e.g. "Default Title", colors, youth sizes, shoe sizes).
 */
export function normalizeSize(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  if (!cleaned) return null;

  // Reject youth / age / height sizes explicitly
  if (YOUTH_OR_NON_ADULT_SIZE_REGEX.test(cleaned)) return null;

  // Split composite variant labels like "Home / L" or "Black - XL"
  const segments = cleaned
    .split(/[\/|]/)
    .map((part) => part.trim())
    .filter(Boolean);

  for (const seg of segments) {
    // Strip common prefixes/suffixes like "Size: M", "Talle L", "Adult XL", "M (EU)"
    const stripped = seg
      .replace(/^(?:size|talle|talla|tamanho|tam\.?|maat|grosse|gr\.?|taglia|taille)\s*[:\-]?\s*/i, '')
      .replace(/\s*\([^)]*\)\s*/g, ' ')
      .replace(/\b(?:adult|men'?s?|hombre|masculino|herren|mannen|regular|standard)\b/gi, '')
      .replace(/^[\s\-–—:]+|[\s\-–—:]+$/g, '')
      .replace(/\s+/g, ' ')
      .toUpperCase();

    if (!stripped) continue;
    const direct = EXACT_SIZE_MAP[stripped];
    if (direct) return direct;

    // Also try hyphen-separated tokens like "ADULT-L" or "BLUE - XL"
    const hyphenParts = stripped.split(/\s*-\s*/).filter(Boolean);
    if (hyphenParts.length > 1) {
      for (const token of hyphenParts) {
        const mapped = EXACT_SIZE_MAP[token];
        if (mapped) return mapped;
      }
    }
  }

  return null;
}

/**
 * Deduplicate and sort a list of raw size values into canonical order (XS..4XL).
 */
export function normalizeSizes(rawList: ReadonlyArray<unknown>): string[] {
  const unique = new Set<string>();
  for (const item of rawList) {
    const normalized = normalizeSize(item);
    if (normalized) unique.add(normalized);
  }
  return Array.from(unique).sort(
    (a, b) => (SIZE_ORDER.get(a) ?? 99) - (SIZE_ORDER.get(b) ?? 99),
  );
}

/**
 * Validate, normalize, and deduplicate scraped products by lowercase name.
 * If a duplicate name appears later with an imageUrl, inStock, or sizes, those are merged.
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
    const inStock = typeof item.inStock === 'boolean' ? item.inStock : undefined;
    const availableSizes = Array.isArray(item.availableSizes)
      ? normalizeSizes(item.availableSizes)
      : undefined;

    if (!name || !productUrl || !/^https?:\/\//i.test(productUrl) || price === null) {
      continue;
    }

    const key = name.toLowerCase();
    const existing = byName.get(key);
    if (!existing) {
      byName.set(key, {
        name,
        price,
        currency,
        productUrl,
        imageUrl,
        ...(inStock !== undefined ? { inStock } : {}),
        ...(availableSizes !== undefined ? { availableSizes } : {}),
      });
    } else {
      if (!existing.imageUrl && imageUrl) {
        existing.imageUrl = imageUrl;
      }
      if (inStock !== undefined) {
        existing.inStock = existing.inStock === true || inStock === true;
      }
      if (availableSizes && availableSizes.length > 0) {
        existing.availableSizes = normalizeSizes([
          ...(existing.availableSizes ?? []),
          ...availableSizes,
        ]);
      }
    }
  }

  return Array.from(byName.values());
}
