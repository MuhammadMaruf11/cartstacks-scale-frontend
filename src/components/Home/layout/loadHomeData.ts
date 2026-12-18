/* eslint-disable @typescript-eslint/no-explicit-any */
import { api } from "@/lib/api";
import endpoints from "@/lib/endpoints";
import { getAllProducts, getRankedProducts } from "@/services/productService";
import { getCategoryTree } from "@/services/categoryPublicService";
import { mapProductToCardProps } from "@/services/productTransformer";
import { getActiveBanners } from "@/services/bannersPublicService";
import {
  getActiveFlashSale,
  getActiveFlashSaleProducts,
} from "@/services/flashSalePublicService";
import { getPublicShops, type PublicShopCard } from "@/services/shopPublicService";
import {
  getHomeReviewData,
  type HomeReviewData,
  type RatedProduct,
} from "@/services/reviewPublicService";
import { getShowcaseCoupons, type PublicShowcaseCoupon } from "@/services/couponPublicService";
import type { ProductProps } from "@/types";
import type { HomeSectionInstance } from "./types";

// Fetches ONLY what the sections in the layout actually need, once, and hands
// the result to every section (the same data layer for "/" and the preview).

export interface HomeData {
  products: ProductProps[];
  rawBySlug: Map<string, any>;
  /** Server-filtered products per section id (flag / category sources), so they are not limited to the main pool. */
  sectionProducts: Map<string, ProductProps[]>;
  /** hand-picked products that are not in the main product pool */
  extraProducts: Map<string, ProductProps>;
  /** category-tabs section id -> category id -> products (server-filtered, not limited to the pool) */
  tabProducts: Map<string, Map<string, ProductProps[]>>;
  /** Top Rated (automatic): real review ranking from the API */
  ranked: RatedProduct[];
  /** Trending (automatic): real recent sales ranking from the API */
  trending: ProductProps[];
  categoryTree: any[];
  banners: any[];
  flashSale: any | null;
  flashProducts: ProductProps[];
  shops: PublicShopCard[];
  /** Redeemable coupons per offers-coupons section id (already filtered by the backend). */
  sectionCoupons: Map<string, PublicShowcaseCoupon[]>;
  reviewData: HomeReviewData;
}

const EMPTY_REVIEWS: HomeReviewData = {
  reviews: [],
  rated: [],
  totalReviews: 0,
  averageRating: null,
};

const PRODUCT_POOL_LIMIT = 100; // unchanged from the original Homepage
const FLASH_FETCH_LIMIT = 24;
const SECTION_FETCH_LIMIT = 60; // per-section ceiling; the editor caps "Maximum items" at the same value
const MAX_SECTION_FETCHES = 12;

// Query the public products API can filter on server-side (it already applies the storefront
// eligibility rules: active, published, active shop). Returns null for sources it cannot filter.
export function serverFilterFor(s: HomeSectionInstance): Record<string, string> | null {
  const c = s.settings ?? {};
  if (s.type === "best-selling") return Array.isArray(c.products) && c.products.length ? null : { isBestSelling: "true" };
  // Products with a sale price set, from the whole catalog (HomeClearance still re-checks the real price).
  if (s.type === "clearance") return c.source === "selected" ? null : { minSalePrice: "0.01" };
  if (s.type !== "product-section") return null;
  switch (c.source) {
    case "new-collection": return { isNew: "true" };
    case "featured": return { isFeatured: "true" };
    case "best-selling": return { isBestSelling: "true" };
    case "category": return typeof c.categoryId === "string" && c.categoryId ? { categoryId: c.categoryId } : null;
    default: return null;
  }
}

const hasPicks = (s: HomeSectionInstance) =>
  (s.type === "product-section" && s.settings.source === "selected") ||
  (s.type === "clearance" && s.settings.source === "selected") ||
  (s.type === "daily-deals" && s.settings.source !== "flash-sale") ||
  s.type === "seasonal-collection" ||
  (s.type === "trending" && s.settings.source === "selected") ||
  ((s.type === "best-selling" || s.type === "accessories" || s.type === "top-rated") && Array.isArray(s.settings.products) && s.settings.products.length > 0);
const uniqueByIdList = (list: ProductProps[]): ProductProps[] => {
  const seen = new Set<string>();
  return list.filter((p) => !!p.id && !seen.has(p.id) && !!seen.add(p.id));
};
const SHOP_FETCH_LIMIT = 48; // the shops API's own page-size ceiling

// Hand-picked products outside the main pool: fetched in batches by id (one request per 100),
// through the public list so the storefront eligibility rules (active, published) still apply.
async function fetchProductsByIds(ids: string[]): Promise<ProductProps[]> {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += 100) chunks.push(ids.slice(i, i + 100));
  const out = await Promise.all(
    chunks.map(async (chunk) => {
      try {
        const raw = await getAllProducts({ ids: chunk.join(","), limit: 100 });
        return (raw as any[]).map(mapProductToCardProps) as ProductProps[];
      } catch {
        return [] as ProductProps[];
      }
    }),
  );
  return out.flat();
}

const isAccessoryName = (n: unknown) => typeof n === "string" && n.toLowerCase().includes("accessor");

// Top-most categories whose name contains "accessor" (their sub-categories are included by the API).
function accessoryCategoryIds(tree: any[]): string[] {
  const ids: string[] = [];
  const walk = (nodes: any[]) => {
    for (const n of nodes) {
      if (isAccessoryName(n.name)) ids.push(n.id);
      else walk(n.children ?? []);
    }
  };
  walk(tree);
  return ids.slice(0, 4);
}

export async function loadHomeData(
  sections: HomeSectionInstance[],
): Promise<HomeData> {
  const has = (...types: string[]) => sections.some((s) => types.includes(s.type));

  let rawProducts: any[] = [];
  try {
    rawProducts = await getAllProducts({ limit: PRODUCT_POOL_LIMIT });
  } catch {
    rawProducts = [];
  }
  const products: ProductProps[] = rawProducts.map(mapProductToCardProps);
  const rawBySlug = new Map<string, any>(rawProducts.map((p) => [p.slug, p]));

  const needTree = has("product-section", "category-tabs", "catalog-gateway", "accessories");
  const pickedIds = new Set<string>();
  sections.forEach((s) => {
    if (hasPicks(s)) {
      (s.settings.products ?? []).forEach((p: any) => p?.id && pickedIds.add(p.id));
    }
  });
  const inPool = new Set(products.map((p) => p.id));
  const missingIds = [...pickedIds].filter((id) => !inPool.has(id));

  // Flag / category sources are fetched per section, filtered by the API, so they are not limited
  // to the latest-100 pool. Any failure just leaves that section on the pool-based fallback.
  const sectionProducts = new Map<string, ProductProps[]>();
  const sectionJobs = sections
    .map((s) => ({ s, f: serverFilterFor(s) }))
    .filter((x): x is { s: HomeSectionInstance; f: Record<string, string> } => !!x.f)
    .slice(0, MAX_SECTION_FETCHES)
    .map(async ({ s, f }) => {
      try {
        const raw = await getAllProducts({ limit: SECTION_FETCH_LIMIT, ...f });
        sectionProducts.set(s.id, (raw as any[]).map(mapProductToCardProps));
      } catch {
        /* fall back to the pool */
      }
    });

  const sectionCoupons = new Map<string, PublicShowcaseCoupon[]>();
  const couponJobs = sections
    .filter((s) => s.type === "offers-coupons")
    .slice(0, MAX_SECTION_FETCHES)
    .map(async (s) => {
      const ids = (Array.isArray(s.settings.coupons) ? s.settings.coupons : [])
        .map((x: any) => x?.id)
        .filter((x: unknown): x is string => typeof x === "string" && !!x);
      sectionCoupons.set(s.id, await getShowcaseCoupons(ids));
    });
  const needFlash =
    has("flash-sale") || sections.some((s) => s.type === "daily-deals" && s.settings.source === "flash-sale");

  const [categoryTree, banners, flashSale, shopsRes, extra] = await Promise.all([
    needTree ? getCategoryTree() : Promise.resolve([]),
    has("hero") ? getActiveBanners() : Promise.resolve([]),
    needFlash ? getActiveFlashSale() : Promise.resolve(null),
    has("shop-showcase")
      ? getPublicShops({ limit: SHOP_FETCH_LIMIT })
      : Promise.resolve({ data: [] as PublicShopCard[] }),
    fetchProductsByIds(missingIds),
    Promise.all(sectionJobs),
    Promise.all(couponJobs),
  ]);

  const tree: any[] = Array.isArray(categoryTree) ? categoryTree : [];

  // Accessories without hand-picked products: real category match, server-side (not the latest-100 pool).
  const accessoryIds = accessoryCategoryIds(tree);
  const tabProducts = new Map<string, Map<string, ProductProps[]>>();
  await Promise.all([
    ...sections
      .filter((s) => s.type === "accessories" && !(Array.isArray(s.settings.products) && s.settings.products.length))
      .slice(0, MAX_SECTION_FETCHES)
      .map(async (s) => {
        if (accessoryIds.length === 0) return;
        try {
          const lists = await Promise.all(
            accessoryIds.map((categoryId) => getAllProducts({ limit: SECTION_FETCH_LIMIT, categoryId })),
          );
          sectionProducts.set(s.id, uniqueByIdList(lists.flat().map(mapProductToCardProps)));
        } catch {
          /* fall back to the pool */
        }
      }),
    ...sections
      .filter((s) => s.type === "category-tabs")
      .slice(0, MAX_SECTION_FETCHES)
      .map(async (s) => {
        const max = Math.min(Number(s.settings.maxTabs) > 0 ? Number(s.settings.maxTabs) : 8, 12);
        const perTab = Number(s.settings.limit) > 0 ? Math.min(Number(s.settings.limit), SECTION_FETCH_LIMIT) : 12;
        const map = new Map<string, ProductProps[]>();
        await Promise.all(
          tree.slice(0, max).map(async (cat: any) => {
            try {
              const raw = await getAllProducts({ limit: perTab, categoryId: cat.id });
              map.set(cat.id, (raw as any[]).map(mapProductToCardProps));
            } catch {
              /* tab falls back to the pool */
            }
          }),
        );
        tabProducts.set(s.id, map);
      }),
  ]);

  const flashProducts: ProductProps[] = flashSale
    ? (((await getActiveFlashSaleProducts({ limit: FLASH_FETCH_LIMIT })).data ?? []) as any[]).map(
        mapProductToCardProps,
      )
    : [];

  const extraList = [...extra];
  // The review sample is only needed for the Reviews section and for hand-picked Top Rated lists;
  // automatic Top Rated uses the API's real ranking below.
  const topRatedPicked = sections.some(
    (s) => s.type === "top-rated" && Array.isArray(s.settings.products) && s.settings.products.length > 0,
  );
  const topRatedAuto = sections.some(
    (s) => s.type === "top-rated" && !(Array.isArray(s.settings.products) && s.settings.products.length > 0),
  );
  const trendingAuto = sections.some((s) => s.type === "trending" && s.settings.source !== "selected");
  const [reviewData, rankedRes, trendingRes] = await Promise.all([
    has("reviews") || topRatedPicked ? getHomeReviewData(products, extraList) : Promise.resolve(EMPTY_REVIEWS),
    topRatedAuto ? getRankedProducts("top-rated", 24) : Promise.resolve(null),
    trendingAuto ? getRankedProducts("trending", 24) : Promise.resolve(null),
  ]);
  const ranked: RatedProduct[] = (rankedRes?.data ?? [])
    .map((raw: any) => {
      const product = mapProductToCardProps(raw) as ProductProps;
      const st = rankedRes?.stats[raw.id];
      return st?.average && st.count ? { product, average: st.average, count: st.count } : null;
    })
    .filter((r): r is RatedProduct => !!r);
  const trending = (trendingRes?.data ?? []).map((raw: any) => mapProductToCardProps(raw) as ProductProps);

  const extraProducts = new Map<string, ProductProps>();
  extra.forEach((p) => p.id && extraProducts.set(p.id, p));

  return {
    sectionProducts,
    products,
    rawBySlug,
    extraProducts,
    tabProducts,
    ranked,
    trending,
    categoryTree: tree,
    banners,
    flashSale,
    flashProducts,
    shops: shopsRes.data,
    sectionCoupons,
    reviewData,
  };
}
