import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getPublicBrands } from "@/services/shopPublicService";
import { buildEntityMetadata } from "@/lib/seoMetadata";
import { pageNumber } from "@/lib/seoPolicy";
import BrandCard from "@/components/shop/BrandCard";
import LoadError from "@/components/shop/LoadError";
import Pagination from "@/components/shop/Pagination";
import SearchBox from "@/components/shop/SearchBox";

export const revalidate = 60;

const PAGE_SIZE = 24;

type SearchParams = Promise<{ page?: string; search?: string }>;

const cleanSearch = (s?: string) => (s?.trim() ? s.trim().slice(0, 120) : undefined);

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const { search, page } = await searchParams;
  return buildEntityMetadata({
    page: pageNumber(page),
    title: "Brands",
    description: "Browse the brands available across our shops.",
    path: "/brands",
    // a search result list shouldn't compete with the directory itself
    noindex: !!cleanSearch(search),
  });
}

// BRAND & SHOP ECOSYSTEM — public Brand listing: only active brands carried by
// an ACTIVE shop (the API filters), each showing the shops that carry it.
export default async function BrandsPage({ searchParams }: { searchParams: SearchParams }) {
  const { page: pageParam, search: rawSearch } = await searchParams;
  const search = cleanSearch(rawSearch);
  const page = Math.max(1, Math.floor(Number(pageParam)) || 1);
  const { data: brands, meta, failed } = await getPublicBrands({ page, limit: PAGE_SIZE, search });

  // A page past the end (stale link, hand-edited URL) goes to the last real page.
  if (!failed && meta.totalPages > 0 && page > meta.totalPages) {
    const qs = new URLSearchParams();
    if (search) qs.set("search", search);
    if (meta.totalPages > 1) qs.set("page", String(meta.totalPages));
    redirect(qs.toString() ? `/brands?${qs}` : "/brands");
  }

  return (
    <div className="container mx-auto px-3 pb-16 pt-32">
      <div className="mb-4 flex items-center gap-2 text-sm text-slate-500">
        <Link href="/" className="hover:text-primary">Home</Link>
        <span>{">"}</span>
        <span className="font-medium text-secondary">Brands</span>
      </div>

      <div className="mb-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold text-secondary">Brands</h1>
          <p className="mt-1 text-slate-500">The brands our shops carry.</p>
        </div>
        <SearchBox action="/brands" defaultValue={search} placeholder="Search brands…" />
      </div>

      {failed ? (
        <LoadError message="We couldn't load the brands right now." retryHref={search ? `/brands?search=${encodeURIComponent(search)}` : "/brands"} />
      ) : brands.length === 0 ? (
        <div className="rounded-xl border border-dashed py-20 text-center text-slate-500 border-border-subtle">
          {search ? (
            <>
              No brands match “{search}”.{" "}
              <Link href="/brands" className="underline">Show all brands</Link>
            </>
          ) : (
            "No brands are available right now."
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-5 md:grid-cols-3 lg:grid-cols-4">
          {brands.map((b) => (
            <BrandCard key={b.id} brand={b} />
          ))}
        </div>
      )}

      <Pagination basePath="/brands" query={{ search }} page={meta.page} totalPages={meta.totalPages} />
    </div>
  );
}
