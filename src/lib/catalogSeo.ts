/* eslint-disable @typescript-eslint/no-explicit-any */
// Product / category SEO assembly (P8). Server-only. The pages stay thin and call
// these; keeping the logic here makes it testable against a fake backend.
import type { Metadata } from "next";
import { absoluteUrl } from "@/lib/siteUrl";
import { buildPageMetadata, getPublicCategory, getPublicProduct, getReviewSummary } from "@/lib/seoServer";
import { clipText, listingSeo, plainText } from "@/lib/seoPolicy";
import { buildBreadcrumbJsonLd, buildProductJsonLd } from "@/lib/structuredData";
import { categoryListQuery, listingIsThin } from "@/lib/categoryListing";
import { getProductsWithMeta } from "@/services/productService";

// ---- product --------------------------------------------------------------
export async function productMetadata(slug: string): Promise<Metadata> {
  let product: any = null;
  try {
    product = await getPublicProduct(slug);
  } catch {
    // Upstream is down: don't throw from metadata (the page body reports the
    // failure itself) and don't let a placeholder title get indexed.
    return { title: "Product", robots: { index: false, follow: false } };
  }
  // No product-specific title/description for a nonexistent/unpublished product.
  if (!product) return { title: "Product not found", robots: { index: false } };

  const title = (product.metaTitle || "").trim() || product.name;
  const description =
    clipText(plainText(product.metaDescription)) ||
    clipText(plainText(product.shortDescription)) ||
    `Buy ${product.name} online.`;

  return buildPageMetadata({
    title,
    description,
    canonicalPath: `/products/${product.slug}`,
    // admin override (validated: same site only); otherwise the clean slug URL
    canonicalOverride: product.canonicalUrl,
    // SEO image → thumbnail → first gallery image (the first one that exists).
    image: product.metaImage || product.thumbnail || product.gallery?.[0],
    keywords: product.metaTags?.length ? product.metaTags : undefined,
  });
}

/** Product + Breadcrumb JSON-LD from the SAME record the page renders. */
export async function productStructuredData(product: any) {
  const url = absoluteUrl(`/products/${product.slug}`);
  const reviewSummary = product.id ? await getReviewSummary(product.id) : null;
  // Mirrors the VISIBLE trail in ProductDetails: Home / Category / Product.
  const crumbs = [
    { name: "Home", url: absoluteUrl("/") },
    ...(product.category?.slug
      ? [{ name: product.category.name, url: absoluteUrl(`/categories/${product.category.slug}`) }]
      : []),
    { name: product.name, url },
  ];
  return {
    product: buildProductJsonLd({ product, url, reviewSummary }),
    breadcrumb: buildBreadcrumbJsonLd(crumbs),
  };
}

// ---- category -------------------------------------------------------------
export async function categoryMetadata(
  slug: string,
  query: { page?: string; sortBy?: string; limit?: string },
): Promise<Metadata> {
  let category: any;
  try {
    category = await getPublicCategory(slug);
  } catch {
    return { title: "Category", robots: { index: false, follow: false } };
  }
  if (!category) return { title: "Category not found", robots: { index: false } };

  const trail: string[] = (category.ancestors ?? []).map((a: { name: string }) => a.name);
  const parentName = trail.length ? trail[trail.length - 1] : undefined;
  const title =
    (category.seoTitle || "").trim() ||
    (parentName ? `${category.name} — ${parentName}` : category.name);
  const description =
    (category.seoDescription || "").trim() ||
    clipText(plainText(category.description)) ||
    (trail.length
      ? `Shop ${category.name} in ${[...trail].reverse().join(" / ")}.`
      : `Browse all ${category.name} products.`);

  // sort/limit variants canonicalise to the clean URL; ?page=N is self-canonical
  // with its own title; nothing here is search- or filter-driven.
    const seo = listingSeo({ path: `/categories/${category.slug}`, query });
    const canonicalPath = seo.canonicalPath ?? `/categories/${category.slug}`;

  // P9: an EMPTY category, or a ?page=N beyond the last page, renders a "no
  // products" shell — a soft-404 with nothing to index. The decision uses the SAME
  // request the page makes (categoryListQuery) so it is served from the page's own
  // cached lookup rather than costing another backend call. If that request fails
  // the state is UNKNOWN and the page stays indexable: an outage must never
  // de-index a category. (The public category API exposes no product count, so
  // this is the only count-free, data-backed signal available.)
  let thin = false;
  try {
    const listQuery = categoryListQuery(category.id, query);
    const list = await getProductsWithMeta(listQuery);
    thin = listingIsThin({ page: listQuery.page, itemCount: list.data.length, total: list.meta.total });
  } catch {
    thin = false;
  }

  return buildPageMetadata({
    title: `${title}${seo.titleSuffix}`,
    description,
      canonicalPath,
    // override applies to the first page only; ?page=N stays self-canonical
      canonicalOverride: canonicalPath.includes("?page=") ? undefined : category.canonicalUrl,
    noindex: seo.noindex || thin,
    image: category.image,
  });
}

/** Mirrors the visible trail: Home > All Categories > ancestors > this category. */
export function categoryBreadcrumb(category: any) {
  return buildBreadcrumbJsonLd([
    { name: "Home", url: absoluteUrl("/") },
    { name: "All Categories", url: absoluteUrl("/categories") },
    ...(category.ancestors ?? []).map((a: { name: string; slug: string }) => ({
      name: a.name,
      url: absoluteUrl(`/categories/${a.slug}`),
    })),
    { name: category.name, url: absoluteUrl(`/categories/${category.slug}`) },
  ]);
}
