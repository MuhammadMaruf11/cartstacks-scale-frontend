import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { getPublicShop, ShopCategoryNode } from "@/services/shopPublicService";
import { getProductsWithMeta } from "@/services/productService";
import { mapProductToCardProps } from "@/services/productTransformer";
import { ProductProps } from "@/types";
import ProductComp from "@/app/(pages)/categories/_components";
import ShopSidebar from "@/components/shop/ShopSidebar";
import LoadError from "@/components/shop/LoadError";
import SearchBox from "@/components/shop/SearchBox";
import { buildEntityMetadata } from "@/lib/seoMetadata";
import { pageNumber } from "@/lib/seoPolicy";
import { safeImageSrc } from "@/lib/slug";

export const revalidate = 60;

const PAGE_SIZE = 12;
const MAX_PAGE_SIZE = 48; // matches the page-size choices the listing offers
const VALID_SORTS = ["newest", "price_asc", "price_desc", "best_selling"];

type SearchParams = Promise<{
  category?: string;
  brand?: string;
  page?: string;
  sortBy?: string;
  limit?: string;
  search?: string;
}>;

const cleanSearch = (v?: string) =>
  v?.trim() ? v.trim().slice(0, 120) : undefined;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: SearchParams;
}): Promise<Metadata> {
  const slug = (await params).slug;
  const { search, category, brand: brandFilter, page } = await searchParams;
  let shop = null;
  try {
    shop = await getPublicShop(slug);
  } catch {
    // a failing API must not break metadata generation; the page itself
    // surfaces the error through the route's error boundary
    return { title: "Shop" };
  }
  // Same outcome as notFound() in the page body — nothing leaked for an
  // unknown / inactive shop.
  if (!shop) return { title: "Shop not found", robots: { index: false } };

  return buildEntityMetadata({
    page: pageNumber(page),
    title: shop.seoTitle || shop.name,
    description:
      shop.seoDescription || shop.description || `Shop ${shop.name} online.`,
    // canonical always follows the CURRENT slug and never includes filters
    path: `/shops/${shop.slug}`,
    keywords: shop.seoKeywords,
    images: [shop.seoImage, shop.bannerImage, shop.coverImage, shop.logo],
    canonicalUrl: shop.canonicalUrl,
    noindex: !!(cleanSearch(search) || category || brandFilter),
  });
}

function flatten(nodes: ShopCategoryNode[], out: ShopCategoryNode[] = []) {
  for (const n of nodes) {
    out.push(n);
    flatten(n.children, out);
  }
  return out;
}

// SHOP ECOSYSTEM — public Shop page. Products come ONLY from this shop
// (`storeSlug`); the sidebar offers only this shop's own categories/brands.
// Filters are query params (`?category=<slug|id>&brand=<slug>`), matching how
// the existing listing pages keep sort/limit/page in the URL, so there are no
// new route segments that could clash with category slugs.
export default async function ShopPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: SearchParams;
}) {
  const slug = (await params).slug;
  const {
    category: categoryParam,
    brand: brandParam,
    page: pageParam,
    sortBy: sortParam,
    limit: limitParam,
    search: rawSearch,
  } = await searchParams;

  const shop = await getPublicShop(slug); // null => 404; other failures throw => error.tsx
  if (!shop) notFound();
  const search = cleanSearch(rawSearch);

  // Category slugs are only unique per parent, so a slug can repeat inside a
  // shop's tree. Links use the id for such repeats; both forms are accepted.
  const all = flatten(shop.categories);
  const slugCounts = new Map<string, number>();
  all.forEach((n) => slugCounts.set(n.slug, (slugCounts.get(n.slug) ?? 0) + 1));
  const categoryKeyOf = (n: ShopCategoryNode) =>
    (slugCounts.get(n.slug) ?? 0) > 1 ? n.id : n.slug;

  const activeCategory = categoryParam
    ? (all.find((n) => n.id === categoryParam) ??
      all.find((n) => n.slug === categoryParam))
    : undefined;
  const activeBrand = brandParam
    ? shop.brands.find((b) => b.slug === brandParam)
    : undefined;

  // A category / brand that this shop no longer carries (removed relationship,
  // stale link) is ignored — say so rather than silently showing everything.
  const staleFilter =
    (!!categoryParam && !activeCategory) || (!!brandParam && !activeBrand);

  const page = Math.max(1, Math.floor(Number(pageParam)) || 1);
  const limit = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, Math.floor(Number(limitParam)) || PAGE_SIZE),
  );
  const sortBy = VALID_SORTS.includes(sortParam ?? "")
    ? (sortParam as string)
    : "newest";

  let rawProducts: any[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
  let meta = { total: 0, page: 1, limit, totalPages: 0 };
  let productsFailed = false;
  try {
    const result = await getProductsWithMeta({
      storeSlug: shop.slug,
      categoryId: activeCategory?.id,
      brandSlug: activeBrand?.slug,
      search,
      page,
      limit,
      sortBy,
    });
    rawProducts = result.data;
    meta = result.meta;
  } catch {
    productsFailed = true;
  }

  // A page past the end goes to the last real page, keeping every filter.
  if (!productsFailed && meta.totalPages > 0 && page > meta.totalPages) {
    const qs = new URLSearchParams();
    if (activeCategory) qs.set("category", categoryKeyOf(activeCategory));
    if (activeBrand) qs.set("brand", activeBrand.slug);
    if (search) qs.set("search", search);
    if (sortParam && sortBy !== "newest") qs.set("sortBy", sortBy);
    if (limitParam) qs.set("limit", String(limit));
    if (meta.totalPages > 1) qs.set("page", String(meta.totalPages));
    redirect(
      qs.toString() ? `/shops/${shop.slug}?${qs}` : `/shops/${shop.slug}`,
    );
  }
  const products: ProductProps[] = rawProducts.map(mapProductToCardProps);
  const hero = safeImageSrc(shop.bannerImage) || safeImageSrc(shop.coverImage);
  const logo = safeImageSrc(shop.logo);
  const filtered = !!(activeCategory || activeBrand || search);

  return (
    <div className="pt-32 pb-8">
      <div className="container mx-auto mb-4 flex items-center gap-2 px-4 text-sm text-slate-500">
        <Link href="/" className="hover:text-primary">
          Home
        </Link>
        <span>{">"}</span>
        <Link href="/shops" className="hover:text-primary">
          Shops
        </Link>
        <span>{">"}</span>
        {filtered ? (
          <Link href={`/shops/${shop.slug}`} className="hover:text-primary">
            {shop.name}
          </Link>
        ) : (
          <span className="font-medium text-secondary">{shop.name}</span>
        )}
        {activeCategory && (
          <>
            <span>{">"}</span>
            <span className="font-medium text-secondary">
              {activeCategory.name}
            </span>
          </>
        )}
        {activeBrand && (
          <>
            <span>{">"}</span>
            <span className="font-medium text-secondary">
              {activeBrand.name}
            </span>
          </>
        )}
      </div>

      {/* Shop identity */}
      <div className="container mx-auto mb-8 px-4">
        <div className="overflow-hidden rounded-xl border border-border-subtle bg-white">
          {/* Banner Image */}
          <div className="relative w-full bg-surface-muted">
            {hero && (
              <Image
                src={hero}
                alt={`${shop.name} banner`}
                height={480}
                width={1688}
                priority
                className="object-cover max-h-120"
              />
            )}
          </div>

          {/* Details Container with Relative positioning for the Logo */}
          <div className="relative px-5 pb-5 pt-0">
            {/* Logo positioned overlapping the banner */}
            <div className="-mt-12 sm:-mt-16 mb-4 inline-block h-24 w-24 shrink-0 overflow-hidden rounded-xl border-4 border-white bg-white shadow-md relative z-10">
              {logo ? (
                <Image
                  src={logo}
                  alt={shop.name}
                  width={96}
                  height={96}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-surface-muted text-2xl font-bold text-slate-400">
                  {shop.name.charAt(0)}
                </div>
              )}
            </div>

            {/* Shop Info Text */}
            <div className="min-w-0 flex-1">
              <h1 className="text-2xl font-bold md:text-3xl text-secondary">
                {shop.name}
              </h1>
              {shop.description && (
                <p className="mt-1 max-w-3xl text-slate-600">
                  {shop.description}
                </p>
              )}
              <p className="mt-2 text-sm text-slate-500">
                {shop.productCount} products · {shop.categoryCount} categories ·{" "}
                {shop.brands.length} brands
              </p>
              {(shop.address || shop.phone || shop.email) && (
                <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500">
                  {shop.address && <span>{shop.address}</span>}
                  {shop.phone && (
                    <a
                      href={`tel:${shop.phone}`}
                      className="hover:text-primary"
                    >
                      {shop.phone}
                    </a>
                  )}
                  {shop.email && (
                    <a
                      href={`mailto:${shop.email}`}
                      className="hover:text-primary"
                    >
                      {shop.email}
                    </a>
                  )}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {staleFilter && (
        <div className="container mx-auto mb-4 px-4">
          <p className="rounded-lg bg-amber-50 px-4 py-2 text-sm text-amber-800">
            That category or brand isn&apos;t available in this shop (any more),
            so it was ignored.
          </p>
        </div>
      )}
      {productsFailed ? (
        <div className="container mx-auto px-3 pb-16">
          <LoadError
            message="We couldn't load the products right now."
            retryHref={`/shops/${shop.slug}`}
          />
        </div>
      ) : (
        <ProductComp
          products={products}
          meta={meta}
          sortBy={sortBy}
          basePath={`/shops/${shop.slug}`}
          sidebar={
            <div className="space-y-6">
              <SearchBox
                action={`/shops/${shop.slug}`}
                defaultValue={search}
                placeholder={`Search ${shop.name} products…`}
                hidden={{
                  category: activeCategory
                    ? categoryKeyOf(activeCategory)
                    : undefined,
                  brand: activeBrand?.slug,
                }}
                className="w-full"
              />
              <ShopSidebar
                shop={shop}
                activeCategory={
                  activeCategory ? categoryKeyOf(activeCategory) : undefined
                }
                activeBrand={activeBrand?.slug}
                categoryKeyOf={categoryKeyOf}
                search={search}
              />
            </div>
          }
          emptyMessage={
            search
              ? `No products in this shop match “${search}”.`
              : filtered
                ? "No products in this shop match the selected category/brand."
                : "This shop has no products yet."
          }
        />
      )}
    </div>
  );
}
