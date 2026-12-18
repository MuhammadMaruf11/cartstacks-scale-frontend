/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { notify } from "@/lib/notify";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { apiErrorMessage } from "@/lib/apiError";
import { useCustomerSession } from "@/hooks/useCustomerSession";

// REVIEWS (Prompt 5–6)
export interface ReviewSummary {
  count: number;
  average: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
}
export interface ReviewPhoto {
  id: string;
  url: string;
  thumbUrl: string;
  displayUrl: string;
  width?: number | null;
  height?: number | null;
  /** only present on the customer's own / admin views */
  status?: "PENDING" | "APPROVED" | "REJECTED";
}
export interface PublicReview {
  id: string;
  images?: ReviewPhoto[];
  rating: number;
  title: string | null;
  comment: string | null;
  reviewerName: string;
  createdAt: string;
  verifiedPurchase: boolean;
}
export interface ReviewMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
export type EligibilityReason = "ELIGIBLE" | "NO_COMPLETED_PURCHASE" | "ALREADY_REVIEWED";
export interface ReviewPayload {
  productId: string;
  rating: number;
  title?: string;
  comment?: string;
}

export const REVIEW_PHOTO_MAX = 4;
export const REVIEW_PHOTO_MAX_BYTES = 3 * 1024 * 1024;
export const REVIEW_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

// Client-side pre-check only (fast feedback); the server re-validates type by file content.
export function checkReviewPhotos(files: File[], alreadyHave = 0): string | null {
  if (alreadyHave + files.length > REVIEW_PHOTO_MAX) return `You can add up to ${REVIEW_PHOTO_MAX} photos.`;
  for (const f of files) {
    if (!REVIEW_PHOTO_TYPES.includes(f.type)) return "Only JPEG, PNG or WebP photos are allowed.";
    if (f.size > REVIEW_PHOTO_MAX_BYTES) return "Each photo must be 3 MB or smaller.";
  }
  return null;
}

async function uploadPhotos(reviewId: string, files: File[]) {
  const fd = new FormData();
  files.forEach((f) => fd.append("files", f));
  await clientApi.post(endpoints.reviews.addImages(reviewId), fd, { headers: { "Content-Type": "multipart/form-data" } });
}

const unwrap = (res: any) => res.data?.data ?? res.data;

/** Public: visible reviews + rating summary (shared by the rating badge and the reviews section). */
export const useProductReviews = (productId?: string, page = 1, limit = 5) =>
  useQuery({
    queryKey: ["reviews", "product", productId, page, limit],
    queryFn: async () => {
      const b = unwrap(await clientApi.get(endpoints.reviews.forProduct(productId!), { params: { page, limit } }));
      return b as { summary: ReviewSummary; data: PublicReview[]; meta: ReviewMeta };
    },
    enabled: !!productId,
    staleTime: 30_000,
    retry: false,
  });

/** Logged-in customers only — asks the SERVER whether they may review (never decided client-side). */
export const useReviewEligibility = (productId?: string) => {
  const { customerId } = useCustomerSession();
  return useQuery({
    queryKey: ["reviews", "eligibility", customerId, productId],
    queryFn: async () => {
      const b = unwrap(await clientApi.get(endpoints.reviews.eligibility(productId!)));
      return b as {
        eligible: boolean;
        reason: EligibilityReason;
        review: {
          id: string;
          rating: number;
          title: string | null;
          comment: string | null;
          images?: ReviewPhoto[];
        } | null;
      };
    },
    enabled: !!customerId && !!productId,
    retry: false,
  });
};

// One toast per action, after everything finished. The review is saved first; photos are a
// second request, so a photo failure is reported honestly ("review saved, photos not").
type PhotoOutcome = { photosFailed: boolean; photoCount: number };
const photoMessage = (o: PhotoOutcome) =>
  o.photosFailed ? " Your photos could not be uploaded; you can add them by editing your review." : o.photoCount ? " Photos appear after approval." : "";

export const useCreateReview = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ photos = [], ...payload }: ReviewPayload & { photos?: File[] }) => {
      const review = unwrap(await clientApi.post(endpoints.reviews.create, payload));
      const outcome: PhotoOutcome = { photosFailed: false, photoCount: photos.length };
      if (photos.length) {
        try {
          await uploadPhotos(review.id, photos);
        } catch {
          outcome.photosFailed = true;
        }
      }
      return outcome;
    },
    onSuccess: (o) => {
      const text = `Thank you! Your review has been posted.${photoMessage(o)}`;
      if (o.photosFailed) notify.warning(text, 7);
      else toast.success(text);
      qc.invalidateQueries({ queryKey: ["reviews"] });
    },
    onError: (err: unknown) => toast.error(apiErrorMessage(err, "Could not submit your review")),
  });
};

export const useUpdateMyReview = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      payload,
      photos = [],
    }: {
      id: string;
      payload: Partial<Omit<ReviewPayload, "productId">>;
      photos?: File[];
    }) => {
      unwrap(await clientApi.patch(endpoints.reviews.updateMine(id), payload));
      const outcome: PhotoOutcome = { photosFailed: false, photoCount: photos.length };
      if (photos.length) {
        try {
          await uploadPhotos(id, photos);
        } catch {
          outcome.photosFailed = true;
        }
      }
      return outcome;
    },
    onSuccess: (o) => {
      const text = `Review updated.${photoMessage(o)}`;
      if (o.photosFailed) notify.warning(text, 7);
      else toast.success(text);
      qc.invalidateQueries({ queryKey: ["reviews"] });
    },
    onError: (err: unknown) => toast.error(apiErrorMessage(err, "Could not update your review")),
  });
};

export const useRemoveMyReviewPhoto = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ reviewId, imageId }: { reviewId: string; imageId: string }) =>
      unwrap(await clientApi.delete(endpoints.reviews.removeImage(reviewId, imageId))),
    onSuccess: () => {
      toast.success("Photo removed");
      qc.invalidateQueries({ queryKey: ["reviews"] });
    },
    onError: (err: unknown) => toast.error(apiErrorMessage(err, "Could not remove the photo")),
  });
};

export const useMyReviews = (page = 1) => {
  const { customerId } = useCustomerSession();
  return useQuery({
    queryKey: ["reviews", "mine", customerId, page],
    queryFn: async () => unwrap(await clientApi.get(endpoints.reviews.mine, { params: { page, limit: 10 } })) as { data: any[]; meta: ReviewMeta },
    enabled: !!customerId,
    retry: false,
  });
};

export const useMyPendingReviews = () => {
  const { customerId } = useCustomerSession();
  return useQuery({
    queryKey: ["reviews", "pending", customerId],
    queryFn: async () => unwrap(await clientApi.get(endpoints.reviews.minePending)) as { data: any[] },
    enabled: !!customerId,
    retry: false,
  });
};

// ---- admin moderation ------------------------------------------------------
export const useAdminReviews = (params: {
  page?: number;
  limit?: number;
  search?: string;
  rating?: number;
  isVisible?: boolean;
}) =>
  useQuery({
    queryKey: ["admin-reviews", params],
    queryFn: async () => unwrap(await clientApi.get(endpoints.reviews.adminList, { params })) as { data: any[]; meta: ReviewMeta },
  });

export const useSetReviewVisibility = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, isVisible }: { id: string; isVisible: boolean }) =>
      unwrap(await clientApi.patch(endpoints.reviews.setVisibility(id), { isVisible })),
    onSuccess: (_d, v) => {
      toast.success(v.isVisible ? "Review is now visible" : "Review hidden");
      qc.invalidateQueries({ queryKey: ["admin-reviews"] });
      qc.invalidateQueries({ queryKey: ["reviews", "product"] });
    },
    onError: (err: unknown) => toast.error(apiErrorMessage(err, "Could not update the review")),
  });
};

export const useDeleteReview = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => unwrap(await clientApi.delete(endpoints.reviews.delete(id))),
    onSuccess: () => {
      toast.success("Review deleted");
      qc.invalidateQueries({ queryKey: ["admin-reviews"] });
      qc.invalidateQueries({ queryKey: ["reviews", "product"] });
    },
    onError: (err: unknown) => toast.error(apiErrorMessage(err, "Could not delete the review")),
  });
};

export const useSetReviewPhotoStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ imageId, status }: { imageId: string; status: "APPROVED" | "REJECTED" | "PENDING" }) =>
      unwrap(await clientApi.patch(endpoints.reviews.setImageStatus(imageId), { status })),
    onSuccess: (_d, v) => {
      toast.success(v.status === "APPROVED" ? "Photo approved" : v.status === "REJECTED" ? "Photo rejected" : "Photo set to pending");
      qc.invalidateQueries({ queryKey: ["admin-reviews"] });
      qc.invalidateQueries({ queryKey: ["reviews", "product"] });
    },
    onError: (err: unknown) => toast.error(apiErrorMessage(err, "Could not update the photo")),
  });
};
