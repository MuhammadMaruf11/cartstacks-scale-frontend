/* eslint-disable @typescript-eslint/no-explicit-any */
import { getProductsWithMeta } from "@/services/productService";
import { getCategoryTree } from "@/services/categoryPublicService";
import { mapProductToCardProps } from "@/services/productTransformer";
import { ProductProps } from "@/types";
import ProductComp from "./_components";
import type { Metadata } from "next";
import { buildPageMetadata, getSiteSeo } from "@/lib/seoServer";
import { listingSeo } from "@/lib/seoPolicy";

export const revalidate = 60;

const PAGE_SIZE = 12;
const VALID_SORTS = ["newest", "price_asc", "price_desc", "best_selling"];

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; sortBy?: string; limit?: string }>;
}): Promise<Metadata> {
  // /categories renders the same product list as /products (plus the category
  // sidebar), so it nominates /products as its canonical instead of competing with it.
  const seo = listingSeo({ path: "/products", query: await searchParams });
  const site = await getSiteSeo();
  return buildPageMetadata({
    title: `All Categories${seo.titleSuffix}`,
    description: `Browse every product category at ${site.siteName}.`,
    canonicalPath: seo.canonicalPath,
    noindex: seo.noindex,
  });
}

export default async function CategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; sortBy?: string; limit?: string }>;
}) {
  const { page: pageParam, sortBy: sortParam, limit: limitParam } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);
  const limit = Number(limitParam) || PAGE_SIZE;
  const sortBy = VALID_SORTS.includes(sortParam ?? "") ? sortParam : "newest";

  let rawProducts: any[] = [];
  let meta = { total: 0, page: 1, limit, totalPages: 0 };
  try {
    const result = await getProductsWithMeta({ page, limit, sortBy });
    rawProducts = result.data;
    meta = result.meta;
  } catch {
    rawProducts = [];
  }

  const rootCategories = await getCategoryTree();
  const allProducts: ProductProps[] = rawProducts.map(mapProductToCardProps);

  return (
    <div className="pt-32 pb-8">
      <div className="container mx-auto px-4 mb-6">
        <h1 className="text-3xl font-bold text-secondary">All Categories</h1>
      </div>
      <ProductComp
        products={allProducts}
        meta={meta}
        sortBy={sortBy}
        basePath="/categories"
        rootCategories={rootCategories}
      />
    </div>
  );
}
