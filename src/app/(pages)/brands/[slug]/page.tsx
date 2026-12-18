/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { getPublicBrand } from "@/services/shopPublicService";
import { getProductsWithMeta } from "@/services/productService";
import { mapProductToCardProps } from "@/services/productTransformer";
import { buildEntityMetadata } from "@/lib/seoMetadata";
import { pageNumber } from "@/lib/seoPolicy";
import { safeImageSrc } from "@/lib/slug";
import { ProductProps } from "@/types";
import ProductComp from "@/app/(pages)/categories/_components";
import LoadError from "@/components/shop/LoadError";
import SearchBox from "@/components/shop/SearchBox";

export const revalidate = 60;

const PAGE_SIZE = 12;
const MAX_PAGE_SIZE = 48; // matches the page-size choices the listing offers
const VALID_SORTS = ["newest", "price_asc", "price_desc", "best_selling"];

type Params = Promise<{ slug: string }>;
type SearchParams = Promise<{ shop?: string; page?: string; sortBy?: string; limit?: string; search?: string }>;

const cleanSearch = (s?: string) => (s?.trim() ? s.trim().slice(0, 120) : undefined);

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}): Promise<Metadata> {
  const slug = (await params).slug;
  const { search, page, shop: shopFilter } = await searchParams;
  let brand = null;
  try {
    brand = await getPublicBrand(slug);
  } catch {
    // a failing API must not break metadata generation; the page itself
    // surfaces the error through the route's error boundary
    return { title: "Brand" };
  }
  // Same outcome as notFound() in the page body — nothing leaked for an
  // unknown / inactive brand.
  if (!brand) return { title: "Brand not found", robots: { index: false } };

  return buildEntityMetadata({
    page: pageNumber(page),
    title: brand.seoTitle || brand.name,
    description: brand.seoDescription || brand.description || `Shop ${brand.name} products online.`,
    // canonical always follows the CURRENT slug and never includes filters
    path: `/brands/${brand.slug}`,
    keywords: brand.seoKeywords,
    images: [brand.seoImage, brand.logo],
    canonicalUrl: brand.canonicalUrl,
    // search results and brand×shop subsets are not separate landing pages
    noindex: !!(cleanSearch(search) || shopFilter),
  });
}

// BRAND & SHOP ECOSYSTEM — public Brand page. Only products that belong to an
// ACTIVE shop are listed (`inActiveStore`), optionally narrowed to one shop
// with `?shop=<slug>` and/or a product search. The shop context is always
// visible and links to that shop.
export default async function BrandPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const slug = (await params).slug;
  const { shop: shopParam, page: pageParam, sortBy: sortParam, limit: limitParam, search: rawSearch } = await searchParams;

  const brand = await getPublicBrand(slug); // null => 404; other failures throw => error.tsx
  if (!brand) notFound();

  const search = cleanSearch(rawSearch);
  // Only a shop that really carries this brand can be selected.
  const activeShop = shopParam ? brand.shops.find((s) => s.slug === shopParam) : undefined;
  const unknownShop = !!shopParam && !activeShop;

  const page = Math.max(1, Math.floor(Number(pageParam)) || 1);
  const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(Number(limitParam)) || PAGE_SIZE));
  const sortBy = VALID_SORTS.includes(sortParam ?? "") ? (sortParam as string) : "newest";

  let rawProducts: any[] = [];
  let meta = { total: 0, page: 1, limit, totalPages: 0 };
  let productsFailed = false;
  try {
    const result = await getProductsWithMeta({
      brandSlug: brand.slug,
      ...(activeShop ? { storeSlug: activeShop.slug } : { inActiveStore: "true" }),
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
    if (activeShop) qs.set("shop", activeShop.slug);
    if (search) qs.set("search", search);
    if (sortParam && sortBy !== "newest") qs.set("sortBy", sortBy);
    if (limitParam) qs.set("limit", String(limit));
    if (meta.totalPages > 1) qs.set("page", String(meta.totalPages));
    redirect(qs.toString() ? `/brands/${brand.slug}?${qs}` : `/brands/${brand.slug}`);
  }

  const products: ProductProps[] = rawProducts.map(mapProductToCardProps);
  const logo = safeImageSrc(brand.logo);
  const retryHref = `/brands/${brand.slug}`;

  const shopHref = (shopSlug?: string) => {
    const qs = new URLSearchParams();
    if (shopSlug) qs.set("shop", shopSlug);
    if (search) qs.set("search", search);
    return qs.toString() ? `/brands/${brand.slug}?${qs}` : `/brands/${brand.slug}`;
  };

  const sidebar = (
    <div className="space-y-6 text-sm">
      <SearchBox
        action={`/brands/${brand.slug}`}
        defaultValue={search}
        placeholder={`Search ${brand.name} products…`}
        hidden={{ shop: activeShop?.slug }}
        className="w-full"
      />
      <div>
        <h3 className="mb-3 font-bold">Shops</h3>
        <ul className="space-y-1">
          <li>
            <Link
              href={shopHref()}
              className={!activeShop ? "font-semibold text-secondary" : "text-slate-600 hover:text-primary"}
              aria-current={!activeShop ? "true" : undefined}
            >
              All shops
            </Link>
          </li>
          {brand.shops.map((s) => {
            const active = activeShop?.id === s.id;
            return (
              <li key={s.id} className="flex items-center justify-between gap-2">
                <Link
                  href={shopHref(s.slug)}
                  className={active ? "font-semibold text-secondary" : "text-slate-600 hover:text-primary"}
                  aria-current={active ? "true" : undefined}
                >
                  {s.name}
                </Link>
                <span className="text-xs text-slate-400">{s.productCount}</span>
              </li>
            );
          })}
        </ul>
      </div>
      {search && (
        <Link
          href={activeShop ? `/brands/${brand.slug}?shop=${activeShop.slug}` : `/brands/${brand.slug}`}
          className="inline-block text-xs text-slate-500 underline hover:text-primary"
        >
          Clear search
        </Link>
      )}
      {activeShop && (
        <Link
          href={`/shops/${activeShop.slug}?brand=${brand.slug}`}
          className="inline-block rounded border px-3 py-1.5 text-xs hover:border-secondary"
        >
          Visit {activeShop.name} &rsaquo;
        </Link>
      )}
    </div>
  );

  return (
    <div className="pt-32">
      <div className="container mx-auto mb-4 flex items-center gap-2 px-4 text-sm text-slate-500">
        <Link href="/" className="hover:text-primary">Home</Link>
        <span>{">"}</span>
        <Link href="/brands" className="hover:text-primary">Brands</Link>
        <span>{">"}</span>
        <span className="font-medium text-secondary">{brand.name}</span>
      </div>

      <div className="container mx-auto mb-8 px-4">
        <div className="flex flex-col gap-5 rounded-xl border border-border-subtle p-5 sm:flex-row sm:items-center">
          <div className="flex h-24 w-40 shrink-0 items-center justify-center rounded-lg bg-surface-bg">
            {logo ? (
              <Image src={logo} alt={brand.name} width={160} height={96} className="max-h-20 w-auto object-contain" />
            ) : (
              <span className="text-3xl font-bold text-gray-300">{brand.name.charAt(0)}</span>
            )}
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold md:text-3xl text-secondary">{brand.name}</h1>
            {brand.description && <p className="mt-1 text-slate-600">{brand.description}</p>}
            <p className="mt-2 text-sm text-slate-500">
              {brand.productCount} product{brand.productCount === 1 ? "" : "s"} across {brand.shops.length} shop
              {brand.shops.length === 1 ? "" : "s"}
            </p>
            <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-slate-500">
              Available in:
              {brand.shops.map((s) => (
                <Link
                  key={s.id}
                  href={`/shops/${s.slug}?brand=${brand.slug}`}
                  className="rounded-full border border-border-subtle px-3 py-0.5 text-xs text-slate-700 hover:border-secondary hover:text-primary"
                >
                  {s.name}
                </Link>
              ))}
            </p>
            {activeShop && (
              <p className="mt-2 text-sm text-slate-500">
                Showing {brand.name} products from <b>{activeShop.name}</b> only.
              </p>
            )}
            {unknownShop && (
              <p className="mt-2 text-sm text-amber-700">
                That shop doesn&apos;t carry {brand.name}, so products from all shops are shown.
              </p>
            )}
          </div>
        </div>
      </div>

      {productsFailed ? (
        <div className="container mx-auto px-3 pb-16">
          <LoadError message="We couldn't load the products right now." retryHref={retryHref} />
        </div>
      ) : (
        <ProductComp
          products={products}
          meta={meta}
          sortBy={sortBy}
          basePath={`/brands/${brand.slug}`}
          sidebar={sidebar}
          emptyMessage={
            search
              ? `No ${brand.name} products match “${search}”${activeShop ? ` in ${activeShop.name}` : ""}.`
              : `No ${brand.name} products are available${activeShop ? ` in ${activeShop.name}` : ""} right now.`
          }
        />
      )}
    </div>
  );
}
