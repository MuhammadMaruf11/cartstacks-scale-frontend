import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getPublicShops } from "@/services/shopPublicService";
import { buildEntityMetadata } from "@/lib/seoMetadata";
import { pageNumber } from "@/lib/seoPolicy";
import ShopCard from "@/components/shop/ShopCard";
import LoadError from "@/components/shop/LoadError";
import Pagination from "@/components/shop/Pagination";
import SearchBox from "@/components/shop/SearchBox";

export const revalidate = 60;

const PAGE_SIZE = 12;

type SearchParams = Promise<{ page?: string; search?: string }>;

const cleanSearch = (s?: string) => (s?.trim() ? s.trim().slice(0, 120) : undefined);

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const { search, page } = await searchParams;
  return buildEntityMetadata({
    page: pageNumber(page),
    title: "Shops",
    description: "Browse our shops — each with its own products, categories and brands.",
    path: "/shops",
    noindex: !!cleanSearch(search),
  });
}

// BRAND & SHOP ECOSYSTEM — public Shop listing: ACTIVE shops only (the API filters).
export default async function ShopsPage({ searchParams }: { searchParams: SearchParams }) {
  const { page: pageParam, search: rawSearch } = await searchParams;
  const search = cleanSearch(rawSearch);
  const page = Math.max(1, Math.floor(Number(pageParam)) || 1);
  const { data: shops, meta, failed } = await getPublicShops({ page, limit: PAGE_SIZE, search });

  // A page past the end (stale link, hand-edited URL) goes to the last real page.
  if (!failed && meta.totalPages > 0 && page > meta.totalPages) {
    const qs = new URLSearchParams();
    if (search) qs.set("search", search);
    if (meta.totalPages > 1) qs.set("page", String(meta.totalPages));
    redirect(qs.toString() ? `/shops?${qs}` : "/shops");
  }

  return (
    <div className="container mx-auto px-3 pb-16 pt-32">
      <div className="mb-4 flex items-center gap-2 text-sm text-slate-500">
        <Link href="/" className="hover:text-primary">Home</Link>
        <span>{">"}</span>
        <span className="font-medium text-secondary">Shops</span>
      </div>

      <div className="mb-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold text-secondary">Our Shops</h1>
          <p className="mt-1 text-slate-500">Each shop has its own products, categories and brands.</p>
        </div>
        <SearchBox action="/shops" defaultValue={search} placeholder="Search shops…" />
      </div>

      {failed ? (
        <LoadError message="We couldn't load the shops right now." retryHref={search ? `/shops?search=${encodeURIComponent(search)}` : "/shops"} />
      ) : shops.length === 0 ? (
        <div className="rounded-xl border border-dashed py-20 text-center text-slate-500 border-border-subtle">
          {search ? (
            <>
              No shops match “{search}”.{" "}
              <Link href="/shops" className="underline">Show all shops</Link>
            </>
          ) : (
            "No shops are available right now."
          )}
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {shops.map((s) => (
            <ShopCard key={s.id} shop={s} />
          ))}
        </div>
      )}

      <Pagination basePath="/shops" query={{ search }} page={meta.page} totalPages={meta.totalPages} />
    </div>
  );
}
