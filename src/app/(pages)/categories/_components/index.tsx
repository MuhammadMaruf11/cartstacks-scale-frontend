"use client";

import { ReactNode, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Select } from "antd";
import { BsGrid3X3GapFill, BsGridFill, BsListUl } from "react-icons/bs";
import ProductCard from "@/components/common/ProductsCard";
import { ProductProps } from "@/types";
import LoadError from "@/components/shop/LoadError";
import {
  ActiveFilterChips,
  DesktopFilterPanel,
  MobileFilterDrawer,
  type BrandOption,
} from "@/components/shop/ProductFilters";
import {
  type CategoryOption,
  type ProductFilters,
  buildFilterUrl,
  countActiveFilters,
} from "@/lib/productFilters";

interface CategoryNode {
  id: string;
  name: string;
  slug: string;
  children?: CategoryNode[];
}

interface CategoryContext extends CategoryNode {
  parent?: CategoryNode | null;
}

interface ProductsMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface ProductCompProps {
  products: ProductProps[];
  meta?: ProductsMeta;
  sortBy?: string;
  basePath?: string;
  category?: CategoryContext | null;
  rootCategories?: CategoryNode[];
  // SHOP ECOSYSTEM: shop/brand pages supply their OWN scoped sidebar
  // (shop categories / brands) instead of the global category hierarchy, and
  // their own empty-state text. Omitted => behaviour is exactly as before.
  sidebar?: ReactNode;
  emptyMessage?: string;
  // MINI PHASE 08: only the All Products page passes this. Omitted => no filter UI, behaviour exactly as before.
  filters?: {
    applied: ProductFilters;
    categories: CategoryOption[];
    brands: BrandOption[];
    brandsFailed?: boolean;
  };
  // The products request FAILED (distinct from "no matches"): show an error + retry instead of an empty list.
  loadError?: boolean;
}

const SORT_OPTIONS = [
  { value: "newest", label: "New" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
  { value: "best_selling", label: "Best Selling" },
];

const PAGE_SIZE_OPTIONS = [12, 24, 30, 48];

export default function ProductComp({
  products,
  meta,
  sortBy = "newest",
  basePath = "/categories",
  category,
  rootCategories,
  sidebar,
  emptyMessage,
  filters,
  loadError,
}: ProductCompProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Column count is a display-only preference (like grid vs list view on
  // any storefront) — it doesn't change what data is fetched, so it's fine
  // as local state rather than something persisted server-side.
  const [columns, setColumns] = useState<2 | 3 | 4>(3);
  // Navigation (sort / page size / filters) runs in a transition so the list can show a loading state while the server
  // re-renders. Still exactly one navigation => one products request.
  const [isPending, startTransition] = useTransition();

  const buildUrl = (overrides: Record<string, string | number | undefined>) => {
    const next = new URLSearchParams(searchParams?.toString());
    Object.entries(overrides).forEach(([key, value]) => {
      if (value === undefined) next.delete(key);
      else next.set(key, String(value));
    });
    const qs = next.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  const handleSortChange = (value: string) => {
    startTransition(() =>
      router.push(buildUrl({ sortBy: value, page: undefined })),
    );
  };

  const handleLimitChange = (value: number) => {
    startTransition(() =>
      router.push(buildUrl({ limit: value, page: undefined })),
    );
  };

  const handleApplyFilters = (next: ProductFilters) => {
    startTransition(() =>
      router.push(buildFilterUrl(basePath, searchParams ?? "", next)),
    );
  };
  const activeFilterCount = filters ? countActiveFilters(filters.applied) : 0;

  const gridColsClass =
    columns === 2
      ? "grid-cols-2"
      : columns === 4
        ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"
        : "grid-cols-2 sm:grid-cols-3";

  const currentPage = meta?.page ?? 1;
  const totalPages = meta?.totalPages ?? 1;

  const pageBtn =
    "flex h-10 min-w-10 items-center justify-center rounded-lg border border-border-subtle bg-surface-bg px-3 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
  const toggleBtn = (on: boolean) =>
    `rounded-md p-2 transition focus-visible:outline-2 focus-visible:outline-primary ${
      on ? "bg-secondary text-white" : "text-text-muted hover:bg-surface-muted"
    }`;
  const linkCls =
    "block rounded-md px-2 py-1 text-text-secondary transition hover:bg-surface-muted hover:text-primary";

  return (
    <div className="container mx-auto px-3 pb-16 pt-2 sm:px-4 sm:pt-4">
      <div className="grid gap-5 md:grid-cols-12 md:gap-7">
        {/* Sidebar — real category hierarchy only, no hardcoded categories/brands */}
        <aside
          className={`min-w-0 md:col-span-3 ${filters ? "hidden md:block" : ""}`}
        >
          <div className="storefront-content-card rounded-2xl border p-4 shadow-xs md:sticky md:top-36 md:p-5">
            {sidebar ? (
              sidebar
            ) : (
              <div>
                <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-secondary">
                  By Category
                </h2>
                {category ? (
                  <div className="space-y-1 text-sm">
                    <Link
                      href={
                        category.parent
                          ? `/categories/${category.parent.slug}`
                          : "/categories"
                      }
                      className="block text-text-muted transition hover:text-primary"
                    >
                      &lsaquo;{" "}
                      {category.parent
                        ? category.parent.name
                        : "All Categories"}
                    </Link>
                    <div className="wrap-break-words pl-2 font-semibold text-secondary">
                      {category.name}
                    </div>
                    {category.children && category.children.length > 0 && (
                      <div className="ml-1 space-y-0.5 border-l border-border-subtle pl-3">
                        {category.children.map((child) => (
                          <Link
                            key={child.id}
                            href={`/categories/${child.slug}`}
                            className={linkCls}
                          >
                            {child.name}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                ) : rootCategories && rootCategories.length > 0 ? (
                  <div className="space-y-0.5 text-sm">
                    {rootCategories.map((cat) => (
                      <Link
                        key={cat.id}
                        href={`/categories/${cat.slug}`}
                        className={linkCls}
                      >
                        {cat.name}
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-text-muted">
                    No categories available yet.
                  </p>
                )}
              </div>
            )}
            {filters && (
              <div className="mt-5 border-t border-border-subtle pt-5">
                <DesktopFilterPanel
                  {...filters}
                  onApply={handleApplyFilters}
                  pending={isPending}
                />
              </div>
            )}
          </div>
        </aside>

        {/* Main content */}
        <div className="min-w-0 md:col-span-9">
          <div className="storefront-content-card mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-3 py-3 shadow-xs sm:px-4">
            {filters && (
              <MobileFilterDrawer
                {...filters}
                onApply={handleApplyFilters}
                pending={isPending}
              />
            )}
            <div className="flex items-center gap-2 text-sm text-text-secondary">
              <span className="hidden sm:inline">Show</span>
              <Select
                size="small"
                aria-label="Products per page"
                value={meta?.limit ?? PAGE_SIZE_OPTIONS[0]}
                onChange={handleLimitChange}
                options={PAGE_SIZE_OPTIONS.map((n) => ({ value: n, label: n }))}
                className="w-20"
              />
              <span className="hidden sm:inline">per page</span>
            </div>

            <div className="flex items-center gap-3 sm:gap-4">
              <div className="hidden items-center gap-1 rounded-lg border border-border-subtle p-1 sm:flex">
                <button
                  type="button"
                  aria-label="2 columns"
                  aria-pressed={columns === 2}
                  onClick={() => setColumns(2)}
                  className={toggleBtn(columns === 2)}
                >
                  <BsListUl size={16} />
                </button>
                <button
                  type="button"
                  aria-label="3 columns"
                  aria-pressed={columns === 3}
                  onClick={() => setColumns(3)}
                  className={toggleBtn(columns === 3)}
                >
                  <BsGridFill size={16} />
                </button>
                <button
                  type="button"
                  aria-label="4 columns"
                  aria-pressed={columns === 4}
                  onClick={() => setColumns(4)}
                  className={toggleBtn(columns === 4)}
                >
                  <BsGrid3X3GapFill size={16} />
                </button>
              </div>

              <div className="flex items-center gap-2 text-sm">
                <span className="hidden text-text-secondary sm:inline">
                  Sort
                </span>
                <Select
                  size="small"
                  aria-label="Sort products"
                  value={sortBy}
                  onChange={handleSortChange}
                  options={SORT_OPTIONS}
                  className="w-40"
                />
              </div>
            </div>
          </div>

          {filters && (
            <ActiveFilterChips
              applied={filters.applied}
              categories={filters.categories}
              brands={filters.brands}
              onApply={handleApplyFilters}
            />
          )}

          <div
            aria-busy={isPending}
            data-testid="product-results"
            className={`relative transition-opacity ${isPending ? "pointer-events-none opacity-50" : ""}`}
          >
            {isPending && (
              <div
                role="status"
                data-testid="products-loading"
                className="absolute inset-x-0 top-0 z-10 flex justify-center pt-6"
              >
                <span className="rounded-full bg-secondary px-4 py-1.5 text-sm font-medium text-white shadow">
                  Updating products…
                </span>
              </div>
            )}
            {loadError ? (
              <LoadError
                message="We couldn't load products right now."
                retryHref={buildUrl({})}
              />
            ) : products.length === 0 ? (
              <div
                data-testid="products-empty"
                className="storefront-content-card rounded-2xl border border-dashed px-5 py-20 text-center text-text-muted"
              >
                {activeFilterCount > 0 ? (
                  <>
                    <p>No products match your filters.</p>
                    <button
                      type="button"
                      onClick={() => handleApplyFilters({})}
                      className="mt-3 rounded-lg border border-border-subtle px-4 py-1.5 text-sm font-semibold text-secondary hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      Clear all filters
                    </button>
                  </>
                ) : (
                  <p>
                    {emptyMessage ?? "No products found in this category yet."}
                  </p>
                )}
              </div>
            ) : (
              <div
                className={`storefront-product-grid grid ${gridColsClass} gap-3 sm:gap-4 lg:gap-5`}
              >
                {products.map((product) => (
                  <ProductCard
                    key={product.id ?? product.slug}
                    product={product}
                  />
                ))}
              </div>
            )}
          </div>

          {meta && meta.total > 0 && (
            <div className="mt-10 flex flex-col items-center gap-4">
              <p className="text-sm text-text-muted">
                Showing {products.length} of {meta.total} products
              </p>
              {totalPages > 1 && (
                <nav
                  className="flex flex-wrap items-center justify-center gap-2"
                  aria-label="Pagination"
                >
                  <Link
                    href={buildUrl({ page: Math.max(1, currentPage - 1) })}
                    aria-disabled={currentPage <= 1}
                    className={`${pageBtn} ${currentPage <= 1 ? "pointer-events-none text-slate-300" : "text-secondary hover:bg-surface-muted"}`}
                  >
                    Previous
                  </Link>
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter(
                      (p) =>
                        p === 1 ||
                        p === totalPages ||
                        Math.abs(p - currentPage) <= 1,
                    )
                    .map((p, idx, arr) => (
                      <span key={p} className="flex items-center gap-2">
                        {idx > 0 && arr[idx - 1] !== p - 1 && (
                          <span className="text-text-muted">…</span>
                        )}
                        <Link
                          href={buildUrl({ page: p })}
                          aria-current={p === currentPage ? "page" : undefined}
                          className={`${pageBtn} ${p === currentPage ? "border-secondary bg-secondary font-bold text-white" : "text-secondary hover:bg-surface-muted"}`}
                        >
                          {p}
                        </Link>
                      </span>
                    ))}
                  <Link
                    href={buildUrl({
                      page: Math.min(totalPages, currentPage + 1),
                    })}
                    aria-disabled={currentPage >= totalPages}
                    className={`${pageBtn} ${currentPage >= totalPages ? "pointer-events-none text-slate-300" : "text-secondary hover:bg-surface-muted"}`}
                  >
                    Next
                  </Link>
                </nav>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
