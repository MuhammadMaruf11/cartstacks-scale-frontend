// MP15B - display helpers shared by the admin coupon list, form and detail. The API never sends generatedPhoneKey; the
// owner phone arrives already masked (ownerPhoneMasked).
export type CouponStatus = "ACTIVE" | "USED" | "EXPIRED" | "UPCOMING" | "INACTIVE";

export const STATUS_COLOR: Record<CouponStatus, string> = {
  ACTIVE: "green",
  USED: "purple",
  EXPIRED: "red",
  UPCOMING: "blue",
  INACTIVE: "default",
};

// The backend refuses to hard-delete a system-generated coupon (it would release the customer's one-coupon-per-phone
// reservation). The UI mirrors that: no delete action for them, Disable is the way to take one out of use.
export const GENERATED_DELETE_BLOCKED =
  "System-generated customer coupons cannot be deleted: that would let the same phone number receive another one. Use Disable instead.";

/** Delete is offered for manual coupons only (the API enforces the same rule). */
export const canDeleteCoupon = (c: { isGenerated?: boolean } | null | undefined): boolean => !!c && !c.isGenerated;

export type ViewState = "loading" | "error" | "empty" | "ready";

/**
 * What the coupon LIST shows. An error with nothing to show is its own state (message + Retry), never an empty table that
 * looks like "no coupons"; a refetch error while rows are on screen keeps the rows (state "ready") and the page adds a banner.
 */
export function listViewState(q: { isLoading: boolean; isError: boolean; rowCount: number }): ViewState {
  if (q.isLoading) return "loading";
  if (q.isError && q.rowCount === 0) return "error";
  return q.rowCount === 0 ? "empty" : "ready";
}

/**
 * What the coupon DETAIL / edit page shows. The edit form is rendered ONLY in "ready": a failed or empty response must never
 * produce a blank form that looks like "create coupon" (saving it would PATCH nothing useful and hides the real problem).
 */
export function detailViewState(q: { isLoading: boolean; isError: boolean; coupon: { id?: string } | null | undefined }): ViewState {
  if (q.isLoading) return "loading";
  if (q.isError) return "error";
  return q.coupon && typeof q.coupon === "object" && q.coupon.id ? "ready" : "empty";
}

/** A short, safe message for an axios-style error (never the raw object). */
export function apiErrorMessage(err: unknown, fallback: string): string {
  const e = err as { response?: { status?: number; data?: { message?: unknown } } } | null;
  const m = e?.response?.data?.message;
  const text = Array.isArray(m) ? m.join(", ") : typeof m === "string" ? m : "";
  return text || fallback;
}
