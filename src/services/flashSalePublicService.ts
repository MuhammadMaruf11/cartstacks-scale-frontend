import { PROMOTIONS_TAG } from "@/lib/cacheTags";
import { api } from "@/lib/api";
import endpoints from "@/lib/endpoints";

// Real store-wide discount event: title/discountType/discountValue/
// startsAt/endsAt/isActive, plus (see FlashSale.products in schema.prisma)
// which specific products participate — getActiveFlashSaleProducts()
// below fetches those, with each variation's flash-sale price computed at
// read time by the backend (never persisted to the product/variation
// itself).
export async function getActiveFlashSale() {
  try {
    const res = await api<any>(endpoints.flashSale.active, {
      next: { revalidate: 30, tags: [PROMOTIONS_TAG] },
    });
    return res.data ?? null;
  } catch {
    return null;
  }
}

// Used by both the homepage slider (small limit) and the flash-sale
// listing page ("All Products", full pagination).
export async function getActiveFlashSaleProducts(params?: { page?: number; limit?: number }) {
  try {
    const res = await api<any>(endpoints.flashSale.activeProducts, {
      params: { page: params?.page, limit: params?.limit },
      next: { revalidate: 30, tags: [PROMOTIONS_TAG] },
    });
    return res.data ?? { sale: null, data: [], meta: { total: 0, page: 1, limit: 6, totalPages: 0 } };
  } catch {
    return { sale: null, data: [], meta: { total: 0, page: 1, limit: 6, totalPages: 0 } };
  }
}
