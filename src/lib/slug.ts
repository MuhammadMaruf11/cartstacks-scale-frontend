// Mirrors backend/src/common/utils/slug.util.ts — keep the two in sync.
export function slugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** https URL or site-relative path (what next/image can render). */
export const IMAGE_URL_RE = /^(https:\/\/\S+|\/\S*)$/;
export const HTTP_URL_RE = /^https?:\/\/\S+$/i;

/**
 * Only https:// URLs and site-relative paths may reach `next/image`; anything
 * else (legacy http://, data:, junk) would throw at render time and take the
 * whole storefront page down, so callers drop it.
 */
export function safeImageSrc(url?: string | null): string | undefined {
  if (!url) return undefined;
  const u = url.trim();
  return IMAGE_URL_RE.test(u) ? u : undefined;
}
