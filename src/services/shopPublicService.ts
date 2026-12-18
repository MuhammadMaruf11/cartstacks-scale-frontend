/* eslint-disable @typescript-eslint/no-explicit-any */
import { api, ApiError } from "@/lib/api";
import endpoints from "@/lib/endpoints";

// SHOP ECOSYSTEM (Prompt 3.2) — server-side fetches for the public Shop and
// Brand pages. The backend only returns ACTIVE shops, and brands carried by an
// active shop; anything else is a 404 (=> null here => notFound()). Any OTHER
// failure (network, 5xx) is NOT a 404: detail fetches rethrow it so the route's
// error boundary shows a retry, and list fetches report `failed: true` instead
// of pretending the directory is empty.

export interface PublicShopCard {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo: string | null;
  coverImage: string | null;
  _count: { products: number; categories: number; brands: number };
}

export interface ShopCategoryNode {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  /** public products in this category AND all categories below it */
  productCount: number;
  children: ShopCategoryNode[];
}

export interface PublicShop {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo: string | null;
  coverImage: string | null;
  bannerImage: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  seoKeywords: string[];
  seoImage: string | null;
  canonicalUrl: string | null;
  productCount: number;
  /** active categories the shop covers (linked + all descendants) */
  categoryCount: number;
  categories: ShopCategoryNode[];
  brands: { id: string; name: string; slug: string; logo: string | null; productCount: number }[];
}

export interface PublicBrandCard {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo: string | null;
  productCount: number;
  shops: { id: string; name: string; slug: string }[];
}

export interface PublicBrand {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  seoKeywords: string[];
  seoImage: string | null;
  canonicalUrl: string | null;
  /** public products in active shops (what the page lists without a shop filter) */
  productCount: number;
  shops: { id: string; name: string; slug: string; logo: string | null; productCount: number }[];
}

interface ListMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
const EMPTY_META = (limit: number): ListMeta => ({ total: 0, page: 1, limit, totalPages: 0 });

const isNotFound = (err: unknown) => err instanceof ApiError && err.status === 404;

export async function getPublicShops(params: { page?: number; limit?: number; search?: string }) {
  try {
    const res = await api<any>(endpoints.stores.publicList, { next: { revalidate: 60 }, params });
    return {
      data: (res.data?.data ?? []) as PublicShopCard[],
      meta: (res.data?.meta ?? EMPTY_META(params.limit ?? 12)) as ListMeta,
      failed: false,
    };
  } catch {
    return { data: [] as PublicShopCard[], meta: EMPTY_META(params.limit ?? 12), failed: true };
  }
}

/** null = the shop does not exist / is inactive (404). Other failures throw. */
export async function getPublicShop(slug: string): Promise<PublicShop | null> {
  try {
    const res = await api<any>(endpoints.stores.publicDetail(slug), { next: { revalidate: 60 } });
    return (res.data ?? null) as PublicShop | null;
  } catch (err) {
    if (isNotFound(err)) return null;
    throw err;
  }
}

export async function getPublicBrands(params: { page?: number; limit?: number; search?: string }) {
  try {
    const res = await api<any>(endpoints.brands.publicList, { next: { revalidate: 60 }, params });
    return {
      data: (res.data?.data ?? []) as PublicBrandCard[],
      meta: (res.data?.meta ?? EMPTY_META(params.limit ?? 24)) as ListMeta,
      failed: false,
    };
  } catch {
    return { data: [] as PublicBrandCard[], meta: EMPTY_META(params.limit ?? 24), failed: true };
  }
}

/** null = the brand does not exist / is inactive / has no active shop (404). Other failures throw. */
export async function getPublicBrand(slug: string): Promise<PublicBrand | null> {
  try {
    const res = await api<any>(endpoints.brands.publicDetail(slug), { next: { revalidate: 60 } });
    return (res.data ?? null) as PublicBrand | null;
  } catch (err) {
    if (isNotFound(err)) return null;
    throw err;
  }
}

/**
 * Every public brand / shop slug, walking ALL pages (no fixed count) — used by
 * the sitemap. A failed page stops the walk and returns what was collected, so
 * a transient error can't take the whole sitemap down.
 */
/**
 * `strict: true` (P9, used by the sitemap) THROWS when the API fails instead of
 * silently returning the slugs gathered so far — a truncated list must be visible.
 * The default keeps the previous lenient behaviour for every other caller.
 */
export async function getAllPublicSlugs(
  kind: "brands" | "shops",
  opts?: { strict?: boolean },
): Promise<string[]> {
  const out: string[] = [];
  const size = kind === "brands" ? 60 : 48; // the API's own page-size ceilings
  const MAX_PAGES = 500; // safety valve against a misbehaving API
  for (let page = 1; page <= MAX_PAGES; page++) {
    const res =
      kind === "brands"
        ? await getPublicBrands({ page, limit: size })
        : await getPublicShops({ page, limit: size });
    if (res.failed) {
      if (opts?.strict) throw new Error(`public ${kind} list failed on page ${page}`);
      break;
    }
    out.push(...res.data.map((r) => r.slug));
    if (page >= res.meta.totalPages) break;
  }
  return out;
}
