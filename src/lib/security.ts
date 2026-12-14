import { createHash, timingSafeEqual } from 'node:crypto';

/**
 * Constant-time string comparison via SHA-256 digest comparison.
 * Avoids both character-by-character timing leaks and length leaks.
 */
export function timingSafeEqualStrings(a: string, b: string): boolean {
  const hashA = createHash('sha256').update(a).digest();
  const hashB = createHash('sha256').update(b).digest();
  return timingSafeEqual(hashA, hashB);
}

/**
 * Validate an optional user-supplied URL, allowing only http:// and https:// schemes.
 * Returns `''` for empty input, the normalized URL if valid, or `null` if invalid/unsafe.
 */
export function sanitizeHttpUrl(raw: unknown): string | null {
  if (raw === undefined || raw === null) return '';
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}
