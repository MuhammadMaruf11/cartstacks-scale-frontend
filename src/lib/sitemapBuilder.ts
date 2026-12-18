/* eslint-disable @typescript-eslint/no-explicit-any */
// Pure sitemap assembly (P8): every data source is injected, so the rules below
// are unit-tested without a backend. app/sitemap.ts wires the real services.
//
// RULES
//  * Only canonical, indexable, public URLs on the storefront origin. With no
//    configured origin the sitemap is EMPTY (relative <loc> values are invalid
//    per sitemaps.org) and a warning is logged.
//  * Excluded on purpose: admin, account/auth, cart/checkout, order pages,
//    wishlist, track-order, internal search/filter/sort/pagination variants,
//    /categories (renders the same product list as /products and canonicalises
//    to it), placeholder pages ("hasn't been set up yet"), directories with no
//    entries, and campaign / flash-sale pages when none is running.
//  * Products/categories/shops/brands come from the PUBLIC API, which only
//    returns published + active records.
//  * `lastModified` is the record's own `updatedAt` when present and valid —
//    never invented.
export const MAX_SITEMAP_URLS = 50_000; // sitemaps.org limit per file
export const PRODUCT_PAGE_SIZE = 100; // backend caps a public page at 100

export interface SitemapDeps {
  siteUrl: string;
  fetchProductPage: (page: number) => Promise<{ data: any[]; meta: { totalPages: number } }>;
  getCategoryTree: () => Promise<any[]>;
  getShopSlugs: () => Promise<string[]>;
  getBrandSlugs: () => Promise<string[]>;
  getPolicyPaths: () => Promise<string[]>; // e.g. ["/terms", "/privacy"] — only those with real content
  hasAbout: () => Promise<boolean>;
  hasFaqs: () => Promise<boolean>;
  hasActiveCampaign: () => Promise<boolean>;
  hasActiveFlashSale: () => Promise<boolean>;
  warn?: (message: string, err?: unknown) => void;
}

export interface SitemapFailure {
  /** which source failed: "products", "categories", "shops", "brands", … */
  source: string;
  /** a catalogue source: without it the sitemap is materially incomplete */
  critical: boolean;
  message: string;
}

export interface SitemapReport {
  entries: SitemapEntry[];
  failures: SitemapFailure[];
}

export interface SitemapEntry {
  url: string;
  lastModified?: Date;
  priority?: number;
}

const validDate = (v: unknown): Date | undefined => {
  if (!v) return undefined;
  const d = new Date(v as string);
  return Number.isNaN(d.getTime()) ? undefined : d;
};

// Catalogue sources whose failure leaves the sitemap materially incomplete.
const CRITICAL = new Set(["products", "categories", "shops", "brands"]);

/** Compatibility wrapper: entries only (failures are still passed to `warn`). */
export async function buildSitemap(deps: SitemapDeps): Promise<SitemapEntry[]> {
  return (await buildSitemapReport(deps)).entries;
}

export async function buildSitemapReport(deps: SitemapDeps): Promise<SitemapReport> {
  const warn = deps.warn ?? (() => {});
  const failures: SitemapFailure[] = [];
  const base = deps.siteUrl;
  if (!base) {
    warn("[sitemap] NEXT_PUBLIC_SITE_URL is not set — returning an empty sitemap (relative URLs are invalid).");
    return { entries: [], failures };
  }
  const fail = (source: string, err: unknown) => {
    failures.push({ source, critical: CRITICAL.has(source), message: err instanceof Error ? err.message : String(err) });
  };

  const seen = new Set<string>();
  const out: SitemapEntry[] = [];
  const add = (path: string, extra: Partial<SitemapEntry> = {}) => {
    const url = `${base}${path}`;
    if (seen.has(url) || out.length >= MAX_SITEMAP_URLS) return;
    seen.add(url);
    out.push({ url, ...extra });
  };
  const safe = async <T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> => {
    try {
      return await fn();
    } catch (err) {
      // never silent: an incomplete sitemap must be visible in the logs
      fail(label, err);
      warn(`[sitemap] ${label} failed; sitemap is incomplete`, err);
      return fallback;
    }
  };

  const [shopSlugs, brandSlugs, policyPaths, about, faqs, campaign, flash] = await Promise.all([
    safe("shops", deps.getShopSlugs, [] as string[]),
    safe("brands", deps.getBrandSlugs, [] as string[]),
    safe("policies", deps.getPolicyPaths, [] as string[]),
    safe("about", deps.hasAbout, false),
    safe("faqs", deps.hasFaqs, false),
    safe("campaign", deps.hasActiveCampaign, false),
    safe("flash-sale", deps.hasActiveFlashSale, false),
  ]);

  add("/", { priority: 1 });
  add("/products");
  if (shopSlugs.length) add("/shops");
  if (brandSlugs.length) add("/brands");
  add("/contact");
  if (about) add("/about");
  if (faqs) add("/queries");
  for (const p of policyPaths) add(p);
  if (campaign) add("/campaign");
  if (flash) add("/flash-sale");

  // Categories at any depth (the public tree contains active categories only).
  const walk = (nodes: any[]) => {
    for (const c of nodes ?? []) {
      if (c?.slug) add(`/categories/${encodeURIComponent(c.slug)}`, { lastModified: validDate(c.updatedAt) });
      if (Array.isArray(c?.children) && c.children.length) walk(c.children);
    }
  };
  walk(await safe("categories", deps.getCategoryTree, [] as any[]));

  for (const s of shopSlugs) add(`/shops/${encodeURIComponent(s)}`);
  for (const s of brandSlugs) add(`/brands/${encodeURIComponent(s)}`);

  // Products: walk the paginated public list (never the whole catalogue at once).
  for (let page = 1; out.length < MAX_SITEMAP_URLS; page++) {
    let res;
    try {
      res = await deps.fetchProductPage(page);
    } catch (err) {
      fail("products", err);
      warn(`[sitemap] product page ${page} failed; sitemap is incomplete`, err);
      break;
    }
    for (const p of res.data) {
      if (p?.slug) add(`/products/${encodeURIComponent(p.slug)}`, { lastModified: validDate(p.updatedAt) });
    }
    if (page >= res.meta.totalPages || res.data.length === 0) break;
  }

  if (out.length >= MAX_SITEMAP_URLS) {
    warn(`[sitemap] reached the ${MAX_SITEMAP_URLS}-URL file limit; remaining URLs were dropped. Split into a sitemap index (generateSitemaps).`);
  }
  return { entries: out, failures };
}
