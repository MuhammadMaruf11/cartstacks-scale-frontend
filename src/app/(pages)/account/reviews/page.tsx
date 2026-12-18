/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Skeleton, Empty } from "antd";
import { StarRating } from "@/components/ui/StarRating";
import { useRequireCustomerAuth } from "@/hooks/useRequireCustomerAuth";
import { useMyPendingReviews, useMyReviews } from "@/hooks/useReviews";
import { apiErrorMessage } from "@/lib/apiError";

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

// REVIEWS (Prompt 5–6) — "My Reviews": delivered products still waiting for a
// review (server-computed from COMPLETED orders) and the reviews already
// written. Writing/editing happens on the product page's review section.
export default function MyReviewsPage() {
  const { isChecking } = useRequireCustomerAuth();
  const [page, setPage] = useState(1);
  const pending = useMyPendingReviews();
  const mine = useMyReviews(page);

  if (isChecking) return <Skeleton active paragraph={{ rows: 6 }} />;

  return (
    <div className="space-y-5 sm:space-y-7">
      <div>
        <h1 className="text-2xl font-bold text-secondary">My Reviews</h1>
        <p className="text-sm text-slate-500">Share your experience with products you&apos;ve received.</p>
      </div>

      <section aria-labelledby="pending-heading" className="rounded-2xl border border-border-subtle bg-white p-4 shadow-xs sm:p-5">
        <h2 id="pending-heading" className="mb-4 text-lg font-semibold">
          Waiting for your review
        </h2>
        {pending.isLoading ? (
          <Skeleton active paragraph={{ rows: 2 }} />
        ) : pending.isError ? (
          <p role="alert" className="text-sm text-red-600">
            {apiErrorMessage(pending.error, "Could not load this list.")}{" "}
            <button type="button" className="underline" onClick={() => pending.refetch()}>
              Try again
            </button>
          </p>
        ) : (pending.data?.data ?? []).length === 0 ? (
          <Empty description="Nothing waiting — delivered products you haven't reviewed will appear here." />
        ) : (
          <ul className="divide-y">
            {pending.data!.data.map((row: any) => (
              <li key={row.product.id} className="flex items-center gap-4 py-3">
                {row.product.thumbnail && (
                  <Image src={row.product.thumbnail} alt="" width={56} height={56} className="h-14 w-14 rounded object-cover" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{row.product.name}</p>
                  <p className="text-xs text-slate-500">
                    Order #{row.order.orderNumber} · {formatDate(row.order.createdAt)}
                  </p>
                </div>
                <Link
                  href={`/products/${row.product.slug}#reviews`}
                  className="shrink-0 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white"
                >
                  Write a review
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="mine-heading" className="rounded-2xl border border-border-subtle bg-white p-4 shadow-xs sm:p-5">
        <h2 id="mine-heading" className="mb-4 text-lg font-semibold">
          Your reviews
        </h2>
        {mine.isLoading ? (
          <Skeleton active paragraph={{ rows: 3 }} />
        ) : mine.isError ? (
          <p role="alert" className="text-sm text-red-600">
            {apiErrorMessage(mine.error, "Could not load your reviews.")}{" "}
            <button type="button" className="underline" onClick={() => mine.refetch()}>
              Try again
            </button>
          </p>
        ) : (mine.data?.data ?? []).length === 0 ? (
          <Empty description="You haven't written any reviews yet." />
        ) : (
          <>
            <ul className="divide-y">
              {mine.data!.data.map((r: any) => (
                <li key={r.id} className="space-y-1 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {r.product.isActive && r.product.isPublished ? (
                      <Link
                        href={`/products/${r.product.slug}#reviews`}
                        className="font-medium hover:underline"
                      >
                        {r.product.name}
                      </Link>
                    ) : (
                      <span className="font-medium">{r.product.name}</span>
                    )}
                    <span className="text-xs text-slate-400">{formatDate(r.createdAt)}</span>
                  </div>
                  <StarRating value={r.rating} size={16} />
                  {r.title && <p className="font-medium">{r.title}</p>}
                  {r.comment && <p className="whitespace-pre-line text-sm text-slate-700">{r.comment}</p>}
                  {!r.isVisible && (
                    <p className="text-xs text-amber-700">This review is currently hidden by the store.</p>
                  )}
                </li>
              ))}
            </ul>
            {mine.data!.meta.totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between text-sm">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="rounded border px-3 py-1.5 disabled:opacity-40 border-border-subtle"
                >
                  ← Previous
                </button>
                <span className="text-slate-500">
                  Page {mine.data!.meta.page} of {mine.data!.meta.totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= mine.data!.meta.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded border px-3 py-1.5 disabled:opacity-40 border-border-subtle"
                >
                  Next →
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
