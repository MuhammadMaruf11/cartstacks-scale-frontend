// ============================================================================
// SEO policy (P8) — pure functions, no framework imports, unit-tested.
//
// INDEXING STRATEGY
//  * Private / transactional routes are NOT indexable. Crawl-wasteful or
//    sensitive ones are also disallowed in robots.txt; the others stay crawlable
//    so a `noindex` directive can actually be seen. (robots.txt is not a
//    security boundary — every private route is still protected by auth.)
//  * Listing pages (products, categories, shops, brands, campaign, flash sale):
//      - `?search=` / filter combinations      -> noindex,follow, NO canonical
//      - `?sortBy=` / `?limit=` variants        -> canonical = the clean URL
//      - `?page=N` (N>=2)                       -> self-canonical `?page=N`,
//                                                  indexable, "– Page N" title
//    Pagination stays fully usable for visitors; only the *indexing signals*
//    are conservative. No customer-facing feature is removed.
// ============================================================================

/** Disallowed in robots.txt AND sent with `X-Robots-Tag: noindex`. */
export const ROBOTS_DISALLOWED_PATHS = [
  "/admin",
  "/account",
  "/checkout",
  "/order-confirmation",
  "/login",
  "/api", // frontend route handlers (health check, admin revalidate): JSON, never pages
] as const;

/**
 * Not disallowed (crawlers must be able to FETCH the page to see the noindex)
 * but never indexed. All also receive `X-Robots-Tag: noindex`.
 */
// "/unsubscribe": its URL carries a personal token, so it must never be indexed or followed.
export const NOINDEX_ONLY_PATHS = ["/wishlist", "/track-order", "/homepage-preview", "/docs", "/unsubscribe"] as const;

export const PRIVATE_PATHS = [...ROBOTS_DISALLOWED_PATHS, ...NOINDEX_ONLY_PATHS] as const;

type Query = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export interface ListingSeoInput {
  /** clean path, e.g. "/categories/shoes" (never includes a query string) */
  path: string;
  query: Query;
  /** keys that make a different product subset (e.g. category, brand) */
  filterKeys?: string[];
}

export interface ListingSeo {
  page: number;
  noindex: boolean;
  /** undefined when noindex (a noindexed page must not nominate a canonical) */
  canonicalPath: string | undefined;
  titleSuffix: string;
}

export function pageNumber(raw: string | string[] | undefined): number {
  const n = Number(first(raw));
  return Number.isInteger(n) && n >= 1 && n <= 10_000 ? n : 1;
}

export function listingSeo({ path, query, filterKeys = [] }: ListingSeoInput): ListingSeo {
  const page = pageNumber(query.page);
  const hasSearch = !!first(query.search)?.trim();
  const hasFilter = filterKeys.some((k) => !!first(query[k])?.trim());
  const noindex = hasSearch || hasFilter;
  return {
    page,
    noindex,
    canonicalPath: noindex ? undefined : page > 1 ? `${path}?page=${page}` : path,
    titleSuffix: page > 1 ? ` – Page ${page}` : "",
  };
}

/** HTML -> plain text, whitespace collapsed. */
export function plainText(html: string | null | undefined): string {
  return (html ?? "")
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/** Clip at a word boundary where possible; adds an ellipsis only when clipped. */
export function clipText(text: string, max = 160): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

/** Absolute http(s) URL only — social/search crawlers can't resolve anything else reliably. */
export function absoluteImage(src: string | null | undefined): string | undefined {
  const s = (src ?? "").trim();
  return /^https?:\/\/[^\s]+$/i.test(s) ? s : undefined;
}

const stripWww = (h: string) => h.toLowerCase().replace(/^www\./, "");

/**
 * A canonical override is only honoured when it is a well-formed absolute http(s) URL on THIS
 * site (same host, www ignored). A typo or a pasted foreign URL can therefore never tell search
 * engines that another domain is the original. When no site URL is passed the check
 * cannot run, so only the format is enforced (as before).
 */
export function validCanonicalOverride(
  v: string | null | undefined,
  siteUrl?: string,
): string | undefined {
  const s = (v ?? "").trim();
  if (!/^https?:\/\/[^\s]+$/i.test(s)) return undefined;
  let url: URL;
  try {
    url = new URL(s);
  } catch {
    return undefined;
  }
  if (siteUrl) {
    try {
      if (stripWww(url.hostname) !== stripWww(new URL(siteUrl).hostname)) return undefined;
    } catch {
      return undefined;
    }
  }
  url.hash = ""; // fragments are never part of a canonical
  return url.toString();
}
