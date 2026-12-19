/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ProductCard from "@/components/common/ProductsCard";
import { mapProductToCardProps } from "@/services/productTransformer";
import { useCustomerSession } from "@/hooks/useCustomerSession";
import { useRemoveFromWishlist, useWishlist } from "@/hooks/useWishlist";
import { apiErrorMessage } from "@/lib/apiError";

// WISHLIST (Prompt 5–6) — the customer's saved products. Server-persisted per
// logged-in customer (see backend WishlistService); a guest sees a log-in
// prompt (the route is intentionally readable, unlike /account/*, so shared
// links land somewhere helpful instead of bouncing).
export default function WishlistPage() {
  const { isLoggedIn } = useCustomerSession();
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, error, isFetching, refetch } = useWishlist(page, 12);
  const remove = useRemoveFromWishlist();

  // The last item of a later page was removed → fall back to the last page.
  const emptyPastFirst = !!data && data.data.length === 0 && (data.meta?.total ?? 0) > 0 && page > 1;
  const lastPage = data?.meta?.totalPages ?? 1;
  useEffect(() => {
    if (emptyPastFirst) setPage(Math.max(1, lastPage));
  }, [emptyPastFirst, lastPage]);

  const shell = (children: React.ReactNode) => (
    <div className="container mx-auto px-3 pb-16 pt-24 sm:px-4 sm:pt-28">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-secondary">My Wishlist</h1>
        <p className="mt-1 text-slate-500">Products you&apos;ve saved for later.</p>
      </div>
      {children}
    </div>
  );

  if (!isLoggedIn) {
    return shell(
      <div className="storefront-content-card rounded-2xl border border-dashed px-5 py-20 text-center">
        <p className="mb-4 text-slate-600">Log in to see and manage your wishlist.</p>
        <Link
          href={`/account/login?callbackUrl=${encodeURIComponent("/wishlist")}`}
          className="inline-flex min-h-11 items-center rounded-lg bg-primary px-6 py-3 font-medium text-white transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Log in
        </Link>
      </div>,
    );
  }

  if (isLoading) {
    return shell(
      <div className="grid grid-cols-2 gap-5 md:grid-cols-3 lg:grid-cols-4" aria-busy="true">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-80 animate-pulse rounded bg-surface-muted" />
        ))}
      </div>,
    );
  }

  if (isError || !data) {
    return shell(
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 py-16 text-center text-red-700">
        <p>{apiErrorMessage(error, "We couldn't load your wishlist right now.")}</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-3 rounded border border-red-300 px-4 py-1.5 text-sm hover:bg-red-100"
        >
          Try again
        </button>
      </div>,
    );
  }

  const { data: entries, meta } = data;

  if (entries.length === 0) {
    return shell(
      <div className="storefront-content-card rounded-2xl border border-dashed px-5 py-20 text-center text-slate-500">
        <p className="mb-4">Your wishlist is empty. Tap the heart on any product to save it here.</p>
        <Link
          href="/products"
          className="inline-flex min-h-11 items-center rounded-lg bg-primary px-6 py-3 font-medium text-white transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Browse products
        </Link>
      </div>,
    );
  }

  return shell(
    <>
      <div className={`storefront-product-grid grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 ${isFetching ? "opacity-60" : ""}`}>
        {entries.map((entry) =>
          entry.available && entry.product ? (
            <div key={entry.id} className="flex flex-col gap-2">
              <div className="relative">
                <ProductCard product={mapProductToCardProps(entry.product)} />
                {!entry.inStock && (
                  <span className="pointer-events-none absolute left-5 top-5 z-10 rounded bg-gray-900 px-2 py-1 text-xs font-semibold text-white">
                    Out of stock
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => remove(entry.productId)}
                className="text-sm text-slate-500 underline hover:text-primary"
              >
                Remove from wishlist
              </button>
            </div>
          ) : (
            <div
              key={entry.id}
              className="flex flex-col items-center justify-center gap-3 rounded border border-dashed bg-surface-bg p-4 text-center border-border-subtle"
            >
              <p className="line-clamp-2 font-medium text-slate-600">{entry.productName ?? "Product"}</p>
              <p className="text-sm text-slate-500">No longer available</p>
              <button
                type="button"
                onClick={() => remove(entry.productId)}
                className="rounded border px-3 py-1.5 text-sm hover:border-secondary"
              >
                Remove
              </button>
            </div>
          ),
        )}
      </div>

      {meta && meta.totalPages > 1 && (
        <nav className="mt-8 flex items-center justify-center gap-4 text-sm" aria-label="Wishlist pages">
          <button
            type="button"
            disabled={page <= 1 || isFetching}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded border px-4 py-2 disabled:opacity-40 border-border-subtle"
          >
            ← Previous
          </button>
          <span className="text-slate-500">
            Page {meta.page} of {meta.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= meta.totalPages || isFetching}
            onClick={() => setPage((p) => p + 1)}
            className="rounded border px-4 py-2 disabled:opacity-40 border-border-subtle"
          >
            Next →
          </button>
        </nav>
      )}
    </>,
  );
}
