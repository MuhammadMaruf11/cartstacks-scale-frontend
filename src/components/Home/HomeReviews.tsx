import Link from "next/link";
import HomeIcon from "./HomeIcon";
import type { HomeReview } from "@/services/reviewPublicService";

const MAX_REVIEWS = 4;

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("") || "?";

// "Verified Customer Reviews" — real, moderated reviews from the existing
// reviews API (verified purchases only). Renders nothing when there are none:
// no placeholder or invented reviews.
export default function HomeReviews({
  reviews,
  totalReviews,
  averageRating,
  title = "Verified Customer Reviews",
  limit,
}: {
  title?: string;
  limit?: number | null;
  reviews: HomeReview[];
  totalReviews: number;
  averageRating: number | null;
}) {
  const shown = reviews.slice(0, limit && limit > 0 ? limit : MAX_REVIEWS);
  if (shown.length === 0) return null;

  return (
    <section
      id="verified-reviews-section"
      className="mx-auto flex w-full max-w-7xl flex-col gap-3"
    >
      <div className="flex items-center justify-between gap-3 px-4">
        <div className="flex items-center gap-2">
          <HomeIcon name="rate_review" className="text-[22px] text-amber-500" />
          <h3 className="text-[16px] font-bold text-primary">
            {title}
          </h3>
        </div>
        {averageRating !== null && (
          <span className="text-[12px] text-text-muted">
            {averageRating.toFixed(1)} / 5.0 ({totalReviews.toLocaleString("en-IN")}{" "}
            {totalReviews === 1 ? "review" : "reviews"})
          </span>
        )}
      </div>
      <div className="grid grid-cols-1 gap-3 px-4 md:grid-cols-2">
        {shown.map((r) => (
          <figure
            key={r.id}
            className="hp-lift flex flex-col justify-between rounded-xl border border-border-subtle bg-white p-4 shadow-xs"
          >
            <div>
              {r.title && (
                <p className="mb-1 text-[13px] font-bold text-primary">
                  {r.title}
                </p>
              )}
              <blockquote className="line-clamp-4 text-[13px] italic leading-relaxed text-text-secondary">
                “{r.comment}”
              </blockquote>
            </div>
            <figcaption className="mt-3 flex items-center justify-between gap-3 border-t border-border-subtle pt-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[13px] font-bold text-primary ring-2 ring-primary/20"
                >
                  {initials(r.reviewerName)}
                </span>
                <div className="min-w-0">
                  <h5 className="truncate text-[13px] font-bold text-primary">
                    {r.reviewerName}
                  </h5>
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-tertiary">
                    <HomeIcon name="verified" className="text-[14px]" />
                    Verified purchase
                  </div>
                  {r.productSlug && (
                    <Link
                      href={`/products/${r.productSlug}`}
                      className="block truncate text-[11px] text-text-muted hover:text-secondary"
                    >
                      {r.productName}
                    </Link>
                  )}
                </div>
              </div>
              <div
                className="flex shrink-0 text-amber-500"
                role="img"
                aria-label={`${r.rating} out of 5 stars`}
              >
                {Array.from({ length: Math.round(r.rating) }, (_, i) => (
                  <HomeIcon key={i} name="star" className="text-[16px]" />
                ))}
              </div>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
