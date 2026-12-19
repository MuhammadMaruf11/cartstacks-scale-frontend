"use client";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import Link from "next/link";
import { StarInput, StarRating } from "@/components/ui/StarRating";
import { useCustomerSession } from "@/hooks/useCustomerSession";
import {
  REVIEW_PHOTO_MAX,
  checkReviewPhotos,
  useCreateReview,
  useProductReviews,
  useRemoveMyReviewPhoto,
  useReviewEligibility,
  useUpdateMyReview,
  type ReviewPhoto,
} from "@/hooks/useReviews";

const COMMENT_MAX = 2000;
const TITLE_MAX = 120;
const PAGE_SIZE = 5;

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

// Review photo thumbnails with a simple, accessible full-size viewer (Esc / arrows / click outside).
function PhotoViewer({
  photos,
  start,
  onClose,
}: {
  photos: ReviewPhoto[];
  start: number;
  onClose: () => void;
}) {
  const [i, setI] = useState(start);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setI((n) => (n + 1) % photos.length);
      if (e.key === "ArrowLeft") setI((n) => (n - 1 + photos.length) % photos.length);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [photos.length, onClose]);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Customer photo"
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/80 p-4"
      onClick={onClose}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={photos[i].displayUrl}
        alt={`Customer photo ${i + 1} of ${photos.length}`}
        className="max-h-[90vh] max-w-[95vw] rounded-lg object-contain"
        onClick={(e) => e.stopPropagation()}
      />
      <button
        type="button"
        onClick={onClose}
        aria-label="Close photo"
        className="absolute right-4 top-4 rounded-full bg-white/90 px-3 py-1 text-sm font-bold text-primary"
      >
        ✕
      </button>
      {photos.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous photo"
            onClick={(e) => {
              e.stopPropagation();
              setI((n) => (n - 1 + photos.length) % photos.length);
            }}
            className="absolute left-3 rounded-full bg-white/90 px-3 py-2 font-bold text-primary"
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="Next photo"
            onClick={(e) => {
              e.stopPropagation();
              setI((n) => (n + 1) % photos.length);
            }}
            className="absolute right-3 rounded-full bg-white/90 px-3 py-2 font-bold text-primary"
          >
            ›
          </button>
        </>
      )}
    </div>
  );
}

function ReviewPhotos({ photos }: { photos: ReviewPhoto[] }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!photos.length) return null;
  return (
    <>
      <ul className="mt-3 flex flex-wrap gap-2" aria-label="Customer photos">
        {photos.map((p, idx) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => setOpen(idx)}
              aria-label={`View customer photo ${idx + 1}`}
              className="block overflow-hidden rounded-lg border border-border-subtle focus-visible:outline-2 focus-visible:outline-primary"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.thumbUrl} alt="" width={80} height={80} loading="lazy" decoding="async" className="h-20 w-20 object-cover" />
            </button>
          </li>
        ))}
      </ul>
      {open !== null && <PhotoViewer photos={photos} start={open} onClose={() => setOpen(null)} />}
    </>
  );
}

// Photo picker used by the review form: previews, count/type/size checks, remove before sending.
function PhotoPicker({
  files,
  setFiles,
  existing,
  reviewId,
  disabled,
}: {
  files: File[];
  setFiles: (f: File[]) => void;
  existing: ReviewPhoto[];
  reviewId?: string;
  disabled: boolean;
}) {
  const remove = useRemoveMyReviewPhoto();
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);
  const used = existing.filter((e) => e.status !== "REJECTED").length;
  const room = REVIEW_PHOTO_MAX - used - files.length;

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!picked.length) return;
    const err = checkReviewPhotos(picked, used + files.length);
    if (err) {
      toast.error(err);
      return;
    }
    setFiles([...files, ...picked]);
  };

  return (
    <div>
      <p className="mb-1 text-sm font-semibold text-primary">
        Photos <span className="font-normal text-text-muted">(optional, up to {REVIEW_PHOTO_MAX}, JPEG/PNG/WebP, 3 MB each)</span>
      </p>
      <div className="flex flex-wrap gap-2">
        {existing.map((p) => (
          <div key={p.id} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.thumbUrl} alt="" width={64} height={64} className="h-16 w-16 rounded-lg object-cover" />
            <span className="absolute inset-x-0 bottom-0 rounded-b-lg bg-black/60 text-center text-[10px] text-white">
              {p.status === "APPROVED" ? "Approved" : p.status === "REJECTED" ? "Rejected" : "Pending"}
            </span>
            {reviewId && (
              <button
                type="button"
                disabled={disabled || remove.isPending}
                onClick={() => remove.mutate({ reviewId, imageId: p.id })}
                aria-label="Remove photo"
                className="absolute -right-1.5 -top-1.5 h-5 w-5 rounded-full bg-red-600 text-xs font-bold text-white"
              >
                ×
              </button>
            )}
          </div>
        ))}
        {previews.map((src, idx) => (
          <div key={src} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" width={64} height={64} className="h-16 w-16 rounded-lg object-cover" />
            <button
              type="button"
              disabled={disabled}
              onClick={() => setFiles(files.filter((_, n) => n !== idx))}
              aria-label="Remove selected photo"
              className="absolute -right-1.5 -top-1.5 h-5 w-5 rounded-full bg-red-600 text-xs font-bold text-white"
            >
              ×
            </button>
          </div>
        ))}
        {room > 0 && (
          <label className="flex h-16 w-16 cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-slate-300 text-2xl text-slate-400 hover:border-primary hover:text-primary">
            <span aria-hidden="true">+</span>
            <span className="sr-only">Add photos</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden disabled={disabled} onChange={onPick} />
          </label>
        )}
      </div>
    </div>
  );
}

// Create / edit form. Eligibility is decided by the SERVER (see
// ReviewsService.create) — this form is only shown to customers the API
// reported as eligible (or who already own a review and are editing it).
function ReviewForm({
  productId,
  existing,
  onDone,
}: {
  productId: string;
  existing?: {
    id: string;
    rating: number;
    title: string | null;
    comment: string | null;
    images?: ReviewPhoto[];
  } | null;
  onDone?: () => void;
}) {
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [title, setTitle] = useState(existing?.title ?? "");
  const [comment, setComment] = useState(existing?.comment ?? "");
  const [touched, setTouched] = useState(false);
  const [photos, setPhotos] = useState<File[]>([]);
  const create = useCreateReview();
  const update = useUpdateMyReview();
  const pending = create.isPending || update.isPending;

  const ratingError =
    touched && rating < 1 ? "Please choose a star rating." : null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (pending || rating < 1) return; // also blocks double submission
    const payload = { rating, title: title.trim(), comment: comment.trim() };
    if (existing) {
      update.mutate(
        { id: existing.id, payload, photos },
        {
          onSuccess: () => {
            setPhotos([]);
            onDone?.();
          },
        },
      );
    } else {
      create.mutate(
        { productId, ...payload, photos },
        {
          onSuccess: () => {
            setPhotos([]);
            onDone?.();
          },
        },
      );
    }
  };

  return (
    <form
      onSubmit={submit}
      className="space-y-4 rounded-xl border border-border-subtle bg-surface-bg p-4"
      noValidate
    >
      <div>
        <p id="review-rating-label" className="mb-1 text-sm font-semibold text-primary">Your rating <span aria-hidden="true">*</span><span className="sr-only">(required)</span></p>
        <StarInput value={rating} onChange={setRating} disabled={pending} />
        {ratingError && (
          <p role="alert" className="mt-1 text-sm text-red-600">
            {ratingError}
          </p>
        )}
      </div>
      <div>
        <label
          htmlFor="review-title"
          className="mb-1 block text-sm font-semibold text-primary"
        >
          Title <span className="font-normal text-text-muted">(optional)</span>
        </label>
        <input
          id="review-title"
          value={title}
          maxLength={TITLE_MAX}
          disabled={pending}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
          placeholder="Sum it up in a few words"
        />
      </div>
      <div>
        <label
          htmlFor="review-comment"
          className="mb-1 block text-sm font-semibold text-primary"
        >
          Review <span className="font-normal text-text-muted">(optional)</span>
        </label>
        <textarea
          id="review-comment"
          value={comment}
          maxLength={COMMENT_MAX}
          rows={4}
          disabled={pending}
          onChange={(e) => setComment(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
          placeholder="What did you like or dislike?"
        />
        <p className="mt-1 text-right text-xs text-text-muted">
          {comment.length}/{COMMENT_MAX}
        </p>
      </div>
      <PhotoPicker
        files={photos}
        setFiles={setPhotos}
        existing={existing?.images ?? []}
        reviewId={existing?.id}
        disabled={pending}
      />
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={pending}
          className="hp-press rounded-lg bg-primary px-5 py-2 text-sm font-bold text-white transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending
            ? "Submitting…"
            : existing
              ? "Update review"
              : "Submit review"}
        </button>
        {existing && onDone && (
          <button
            type="button"
            onClick={onDone}
            disabled={pending}
            className="rounded-lg border border-slate-300 px-5 py-2 text-sm font-semibold text-text-secondary hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-primary"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

function WriteReview({
  productId,
  productSlug,
}: {
  productId: string;
  productSlug?: string;
}) {
  const { isLoggedIn } = useCustomerSession();
  const { data, isLoading, isError, refetch } = useReviewEligibility(productId);
  const [editing, setEditing] = useState(false);

  if (!isLoggedIn) {
    const callback = productSlug ? `/products/${productSlug}` : "/";
    return (
      <p className="rounded-xl border border-border-subtle bg-surface-muted px-4 py-3 text-sm text-text-secondary">
        <Link
          href={`/account/login?callbackUrl=${encodeURIComponent(callback)}`}
          className="font-semibold text-secondary underline focus-visible:outline-2 focus-visible:outline-primary"
        >
          Log in
        </Link>{" "}
        to review products you&apos;ve purchased.
      </p>
    );
  }
  if (isLoading)
    return (
      <div
        className="h-10 animate-pulse rounded-lg bg-surface-muted"
        aria-busy="true"
      />
    );
  if (isError || !data) {
    return (
      <p
        role="alert"
        className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
      >
        We couldn&apos;t check whether you can review this product.{" "}
        <button
          type="button"
          onClick={() => refetch()}
          className="font-semibold text-secondary underline focus-visible:outline-2 focus-visible:outline-primary"
        >
          Try again
        </button>
      </p>
    );
  }

  if (data.reason === "ELIGIBLE") return <ReviewForm productId={productId} />;

  if (data.reason === "ALREADY_REVIEWED" && data.review) {
    return editing ? (
      <ReviewForm
        productId={productId}
        existing={data.review}
        onDone={() => setEditing(false)}
      />
    ) : (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-tertiary">
        <span>You&apos;ve already reviewed this product. Thank you!</span>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="font-semibold text-secondary underline focus-visible:outline-2 focus-visible:outline-primary"
        >
          Edit my review
        </button>
      </div>
    );
  }

  return (
    <p className="rounded-xl border border-border-subtle bg-surface-muted px-4 py-3 text-sm text-text-secondary">
      Only customers with a delivered order of this product can review it.
    </p>
  );
}

export default function ProductReviews({
  productId,
  productName,
  productSlug,
}: {
  productId?: string;
  productName?: string;
  productSlug?: string;
}) {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, isFetching, refetch } = useProductReviews(
    productId,
    page,
    PAGE_SIZE,
  );
  if (!productId) return null;

  const summary = data?.summary;
  const meta = data?.meta;

  return (
    <section
      id="reviews"
      className="mx-auto w-full max-w-7xl scroll-mt-40 px-4 pb-16"
      aria-labelledby="reviews-heading"
    >
      <div className="rounded-xl border border-border-subtle bg-white p-4 shadow-xs sm:p-6">
        <h2 id="reviews-heading" className="mb-5 text-lg font-bold text-primary">
          Customer Reviews{productName ? ` — ${productName}` : ""}
        </h2>

        <div className="grid gap-8 md:grid-cols-[280px_minmax(0,1fr)]">
          {/* summary */}
          <div className="space-y-4">
            {isLoading ? (
              <div
                className="h-32 animate-pulse rounded-lg bg-surface-muted"
                aria-busy="true"
              />
            ) : summary && summary.count > 0 ? (
              <>
                <div className="flex items-end gap-3">
                  <span className="text-5xl font-extrabold leading-none text-foreground">
                    {summary.average.toFixed(1)}
                  </span>
                  <div>
                    <StarRating value={summary.average} size={18} />
                    <p className="text-sm text-text-secondary">
                      {summary.count} review{summary.count === 1 ? "" : "s"}
                    </p>
                  </div>
                </div>
                <ul className="space-y-1.5" aria-label="Rating breakdown">
                  {([5, 4, 3, 2, 1] as const).map((n) => {
                    const c = summary.distribution[n] ?? 0;
                    const pct = summary.count
                      ? Math.round((c / summary.count) * 100)
                      : 0;
                    return (
                      <li key={n} className="flex items-center gap-2 text-sm">
                        <span className="w-6 text-right" aria-hidden="true">{n}★</span>
                        <span className="sr-only">{n} star: {c} review{c === 1 ? "" : "s"}</span>
                        <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
                          <span
                            className="block h-full bg-amber-400"
                            style={{ width: `${pct}%` }}
                          />
                        </span>
                        <span className="w-8 text-text-secondary" aria-hidden="true">{c}</span>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : (
              !isError && (
                <p className="text-sm text-text-secondary">No ratings yet.</p>
              )
            )}
          </div>

          <div className="space-y-6">
            <WriteReview productId={productId} productSlug={productSlug} />

            {isError ? (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-6 text-center text-sm text-red-700"
              >
                We couldn&apos;t load reviews right now.{" "}
                <button
                  type="button"
                  onClick={() => refetch()}
                  className="font-semibold text-secondary underline focus-visible:outline-2 focus-visible:outline-primary"
                >
                  Try again
                </button>
              </div>
            ) : isLoading ? (
              <div className="space-y-3" aria-busy="true">
                {[0, 1].map((i) => (
                  <div
                    key={i}
                    className="h-24 animate-pulse rounded-lg bg-surface-muted"
                  />
                ))}
              </div>
            ) : data && data.data.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 py-10 text-center text-text-secondary">
                No reviews yet. Be the first to share your experience.
              </p>
            ) : (
              <ul className={`space-y-3 ${isFetching ? "opacity-60" : ""}`} aria-busy={isFetching}>
                {data?.data.map((r) => (
                  <li key={r.id} className="rounded-xl border border-border-subtle bg-white p-4">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <StarRating value={r.rating} size={16} />
                      {r.title && <h3 className="font-bold text-primary">{r.title}</h3>}
                    </div>
                    {r.comment && (
                      <p className="mt-2 whitespace-pre-line break-words text-sm text-foreground">
                        {r.comment}
                      </p>
                    )}
                    <ReviewPhotos photos={r.images ?? []} />
                    <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-text-secondary">
                      <span className="font-semibold text-primary">{r.reviewerName}</span>
                      <span aria-hidden="true">·</span>
                      <time dateTime={r.createdAt}>{formatDate(r.createdAt)}</time>
                      {r.verifiedPurchase && (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-tertiary">
                          <span aria-hidden="true">✓ </span>Verified purchase
                        </span>
                      )}
                    </p>
                  </li>
                ))}
              </ul>
            )}

            {meta && meta.totalPages > 1 && (
              <nav
                className="flex items-center justify-between text-sm"
                aria-label="Review pages"
              >
                <button
                  type="button"
                  disabled={page <= 1 || isFetching}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-text-secondary hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ← Previous
                </button>
                <span className="text-text-secondary" aria-live="polite">
                  Page {meta.page} of {meta.totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= meta.totalPages || isFetching}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-text-secondary hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next →
                </button>
              </nav>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
