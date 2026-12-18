/* eslint-disable @typescript-eslint/no-explicit-any */
import { api } from "@/lib/api";
import endpoints from "@/lib/endpoints";
import type { PublicReview, ReviewSummary } from "@/hooks/useReviews";
import type { ProductProps } from "@/types";

// Server-side read of the EXISTING public reviews endpoint
// (GET /v1/reviews/product/:id → { summary, data, meta }). The backend only
// returns visible (moderated) reviews and flags `verifiedPurchase` itself —
// nothing is decided or invented here. There is no site-wide reviews endpoint,
// so the Homepage samples the products it already loaded.

export interface HomeReview extends PublicReview {
  productId: string;
  productName: string;
  productSlug: string;
}

export interface RatedProduct {
  product: ProductProps;
  average: number;
  count: number;
}

export interface HomeReviewData {
  reviews: HomeReview[];
  rated: RatedProduct[];
  /** totals across the sampled products only */
  totalReviews: number;
  averageRating: number | null;
}

const SAMPLE_PRODUCTS = 24;

async function fetchOne(p: ProductProps) {
  try {
    const res = await api<any>(endpoints.reviews.forProduct(p.id!), {
      next: { revalidate: 120 },
      params: { page: 1, limit: 3 },
    });

    // ব্যাকএন্ড রেসপন্স স্ট্রাকচার অনুযায়ী সঠিক আনর‍্যাপ
    const body = res?.data ?? res;

    return {
      product: p,
      summary: body?.summary,
      reviews: body?.data ?? body?.reviews ?? [],
    };
  } catch (err) {
    console.error(`Error fetching reviews for product ${p.id}:`, err);
    return null;
  }
}

export async function getHomeReviewData(
  products: ProductProps[],
  // hand-picked products (e.g. a Top Rated section's own list): always included in the sample
  priority: ProductProps[] = [],
): Promise<HomeReviewData> {
  // ১. স্যাম্পল প্রোডাক্টগুলো ঠিকমতো পাস হচ্ছে কিনা দেখার জন্য:
  const base = products.filter((p) => p.id).slice(0, SAMPLE_PRODUCTS);
  const seen = new Set(base.map((p) => p.id));
  const sample = [...base, ...priority.filter((p) => p.id && !seen.has(p.id)).slice(0, 60)];

  const results = (await Promise.all(sample.map(fetchOne))).filter(
    (r): r is NonNullable<typeof r> => r !== null,
  );

  const rated: RatedProduct[] = results
    .filter((r) => r.summary && r.summary.count > 0)
    .map((r) => ({
      product: r.product,
      average: r.summary!.average,
      count: r.summary!.count,
    }))
    .sort((a, b) => b.average - a.average || b.count - a.count);

  const reviews: HomeReview[] = results
    .flatMap((r) =>
      r.reviews.map((rv: any) => ({
        ...rv,
        productId: r.product.id!,
        productName: r.product.name ?? "",
        productSlug: r.product.slug ?? "",
      })),
    )
    // ⚠️ ৩. এই ফিল্টারটির কারণে অনেক সময় রিভিউ ড্রপ হয়ে যেতে পারে!
    // কারণ ব্যাকএন্ড থেকে `verifiedPurchase: false` আসলে অথবা কমেন্ট খালি থাকলে এটি বাদ দিয়ে দেয়।
    .filter((rv) => {
      const isValid = rv.verifiedPurchase && !!rv.comment?.trim();

      return isValid;
    })
    .sort(
      (a, b) =>
        b.rating - a.rating ||
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

  const totalReviews = rated.reduce((s, r) => s + r.count, 0);
  const averageRating =
    totalReviews > 0
      ? rated.reduce((s, r) => s + r.average * r.count, 0) / totalReviews
      : null;

  return { reviews, rated, totalReviews, averageRating };
}
