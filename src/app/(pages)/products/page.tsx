/* eslint-disable @typescript-eslint/no-explicit-any */
import { getProductsWithMeta } from "@/services/productService";
import { getCategoryTree } from "@/services/categoryPublicService";
import { mapProductToCardProps } from "@/services/productTransformer";
import { ProductProps } from "@/types";
import ProductComp from "../categories/_components";
import type { Metadata } from "next";
import { buildPageMetadata, getSiteSeo } from "@/lib/seoServer";
import { clipText, listingSeo } from "@/lib/seoPolicy";
import { getPublicBrands } from "@/services/shopPublicService";
import { FILTER_KEYS, flattenCategories, parseFilters, toApiParams } from "@/lib/productFilters";

export const revalidate = 60;

const PAGE_SIZE = 12;
const VALID_SORTS = ["newest", "price_asc", "price_desc", "best_selling"];

type SearchParams = {
  search?: string;
  page?: string;
  sortBy?: string;
  limit?: string;
  // Mini Phase 08 filters - all already supported by GET /v1/products/public
  categoryId?: string;
  brandId?: string;
  minPrice?: string;
  maxPrice?: string;
  stockStatus?: string;
};

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}): Promise<Metadata> {
  const query = await searchParams;
  // Internal search results are noindex (no canonical); sort/limit variants
  // canonicalise to /products; ?page=N is self-canonical (see lib/seoPolicy.ts).
  const seo = listingSeo({ path: "/products", query, filterKeys: [...FILTER_KEYS] });
  const search = query.search?.trim();
  const site = await getSiteSeo();
  return buildPageMetadata({
    title: `${search ? `Search results for "${clipText(search, 60)}"` : "All Products"}${seo.titleSuffix}`,
    description: search ? undefined : `Browse all products from ${site.siteName}.`,
    canonicalPath: seo.canonicalPath,
    noindex: seo.noindex,
  });
}

export default async function ProductPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { search, page: pageParam, sortBy: sortParam, limit: limitParam } = await searchParams;

  const page = Math.max(1, Number(pageParam) || 1);
  const limit = Number(limitParam) || PAGE_SIZE;
  const sortBy = VALID_SORTS.includes(sortParam ?? "") ? sortParam : "newest";
  const filters = parseFilters(await searchParams);

  let rawProducts: any[] = [];
  let meta = { total: 0, page: 1, limit, totalPages: 0 };
  let loadError = false;
  // One products request + the (cached) category tree + the (cached) brand list, in parallel.
  const [productsResult, rootCategories, brandsResult] = await Promise.all([
    getProductsWithMeta({
      page,
      limit,
      sortBy,
      ...(search && { search }),
      ...toApiParams(filters),
    }).catch(() => null),
    getCategoryTree(),
    getPublicBrands({ page: 1, limit: 60 }),
  ]);
  if (productsResult) {
    rawProducts = productsResult.data;
    meta = productsResult.meta;
  } else {
    loadError = true;
  }
  const allProducts: ProductProps[] = rawProducts.map(mapProductToCardProps);

  return (
    <div className="pt-32 pb-8">
      <div className="container mx-auto px-4 mb-6">
        <h1 className="text-3xl font-bold text-secondary">
          {search ? `Search results for "${search}"` : "All Products"}
        </h1>
      </div>
      <ProductComp
        products={allProducts}
        meta={meta}
        sortBy={sortBy}
        basePath="/products"
        rootCategories={rootCategories}
        loadError={loadError}
        filters={{
          applied: filters,
          categories: flattenCategories(rootCategories),
          brands: brandsResult.data.map((b) => ({ id: b.id, name: b.name })),
          brandsFailed: brandsResult.failed,
        }}
      />
    </div>
  );
}
