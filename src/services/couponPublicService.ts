import { api } from "@/lib/api";
import endpoints from "@/lib/endpoints";

export interface PublicShowcaseCoupon {
  id: string;
  code: string;
  discountType: "PERCENTAGE" | "FIXED" | string;
  discountValue: number | string;
  minOrderValue?: number | string | null;
  expiresAt?: string | null;
  discountScope?: string;
}

// Only the coupons an admin picked for a Homepage section, and only while they are redeemable
// (the backend drops inactive / expired / used-up / customer-specific ones).
export async function getShowcaseCoupons(ids: string[]): Promise<PublicShowcaseCoupon[]> {
  if (ids.length === 0) return [];
  try {
    const res = await api<any>(endpoints.coupons.publicByIds, {
      params: { ids: ids.join(",") },
      next: { revalidate: 60 },
    });
    return Array.isArray(res?.data) ? res.data : [];
  } catch {
    return [];
  }
}
