/* eslint-disable @typescript-eslint/no-explicit-any */
import { PROMOTIONS_TAG } from "@/lib/cacheTags";
import { api } from "@/lib/api";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

// ১. পাবলিক সাইট বা সার্ভার কম্পোনেন্টের জন্য (ISR / SSR সাপোর্টেড)
// LIGHTWEIGHT PUBLIC READ PATH (see latest audit, "Task 1") — uses the
// smaller public projection (endpoints.products.publicList) instead of the
// full admin shape; same pagination/filtering behavior, just fewer fields
// and relations per product.
export async function getAllProducts(params?: any) {
  const res = await api<any>(endpoints.products.publicList, {
    next: { revalidate: 60, tags: [PROMOTIONS_TAG] },
    ...(params && { params }),
  });
  // res.data is the {data, meta} pagination envelope — callers want the array.
  return res.data?.data ?? [];
}

// Same endpoint, but returns the real pagination meta alongside the data —
// used by pages that need actual page numbers/totals (e.g. category
// listing) rather than just an array of everything.
export async function getProductsWithMeta(params?: any): Promise<{
  data: any[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}> {
  const res = await api<any>(endpoints.products.publicList, {
    next: { revalidate: 60, tags: [PROMOTIONS_TAG] },
    ...(params && { params }),
  });
  return {
    data: res.data?.data ?? [],
    meta: res.data?.meta ?? { total: 0, page: 1, limit: 12, totalPages: 0 },
  };
}

export async function getProductBySlug(slug: string) {
  // No time-based Next.js data cache here: stock is time-sensitive and this
  // was a second, uncontrollable cache layered on top of the backend's own
  // Redis cache (which IS correctly invalidated on every stock change —
  // see ProductsService/InventoryService/PurchasesService/OrdersService).
  // A 60s revalidate window here meant stock could still look stale for up
  // to a minute after a fix on the backend side, with no way to bust it on
  // demand. Always hit the network so Redis is the single source of cache
  // truth for this data.
  const res = await api<any>(endpoints.products.publicBySlug(slug), {
    cache: "no-store",
  });
  return res.data;
}

// Client-side variant (e.g. cart drawer's variant-change modal) — the
// backend route resolves by id OR slug, so a real productId works here too.
export async function getProductByIdClient(id: string) {
  const { data } = await clientApi.get(endpoints.products.publicBySlug(id));
  return data?.data ?? data;
}

// ২. অ্যাডমিন প্যানেল বা ক্লায়েন্ট সাইডের জন্য (React Query দিয়ে ফেচ করার উদ্দেশ্যে)
export async function fetchAdminProducts(params?: any) {
  const res = await clientApi.get(endpoints.products.list, { params });
  return res.data;
}

// Storefront rankings computed by the API from real reviews (top-rated) or recent orders (trending).
export async function getRankedProducts(
  kind: "top-rated" | "trending",
  limit = 24,
): Promise<{ data: any[]; stats: Record<string, { average?: number; count?: number; sold?: number }> }> {
  try {
    const res = await api<any>(endpoints.products.publicRanked(kind), {
      next: { revalidate: 120, tags: [PROMOTIONS_TAG] },
      params: { limit },
    });
    const body = res?.data ?? res;
    return { data: body?.data ?? [], stats: body?.stats ?? {} };
  } catch {
    return { data: [], stats: {} };
  }
}

export interface PickerProduct {
  id: string;
  name: string;
  slug: string;
  sku: string | null;
  thumbnail: string | null;
  isActive: boolean;
  isPublished: boolean;
  category: { id: string; name: string } | null;
  brand: { id: string; name: string } | null;
  variationCount: number;
  price: number | null;
  salePrice: number | null;
  stock: number;
}

export interface PickerParams {
  search?: string;
  categoryId?: string;
  brandId?: string;
  status?: "active" | "hidden";
  stockStatus?: "in_stock" | "out_of_stock";
  sortBy?: "newest" | "oldest" | "name_asc" | "name_desc" | "updated_desc";
  ids?: string;
  page?: number;
  limit?: number;
}

// Server-side, paginated product search for admin pickers (never loads the whole catalog).
export async function fetchPickerProducts(
  params: PickerParams,
): Promise<{ data: PickerProduct[]; meta: { total: number; page: number; limit: number; totalPages: number } }> {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ""),
  );
  const res = await clientApi.get(endpoints.products.picker, { params: clean });
  // Works whether or not the API wraps the {data, meta} envelope in another {data}.
  const root = res.data;
  const body = Array.isArray(root?.data) ? root : (root?.data ?? root);
  return {
    data: body?.data ?? [],
    meta: body?.meta ?? { total: 0, page: 1, limit: 20, totalPages: 0 },
  };
}

export async function fetchProductBySlug(slug: string) {
  // endpoints.products.detail অথবা endpoints.products.bySlug যা আপনার এপিআই রুট ফলো করে
  const res = await clientApi.get(endpoints.products.detail(slug));
  return res.data;
}

// ৩. প্রোডাক্ট ক্রিয়েট, আপডেট ও ডিলিট সার্ভিস (অ্যাডমিন প্যানেল)
export async function createProduct(productData: FormData | any) {
  const res = await clientApi.post(endpoints.products.create, productData, {
    headers:
      productData instanceof FormData
        ? { "Content-Type": "multipart/form-data" }
        : undefined,
  });
  return res.data;
}

export async function updateProduct({
  slug,
  formData,
}: {
  slug: string;
  formData: FormData | any;
}) {
  const res = await clientApi.patch(endpoints.products.update(slug), formData, {
    headers:
      formData instanceof FormData
        ? { "Content-Type": "multipart/form-data" }
        : undefined,
  });
  return res.data;
}

// Reference counts per variation (purchase / order / cart records), used by the
// product form before a bulk delete.
export async function fetchVariationReferences(productId: string) {
  const res = await clientApi.get(endpoints.products.variationReferences(productId));
  return res.data;
}

export async function deleteProduct(id: string) {
  const res = await clientApi.delete(endpoints.products.delete(id));
  return res.data;
}

export async function updateProductFlags(
  id: string,
  flags: Partial<{
    isActive: boolean;
    isPublished: boolean;
    isNew: boolean;
    isFeatured: boolean;
    isBestSelling: boolean;
  }>,
) {
  const res = await clientApi.patch(endpoints.products.updateFlags(id), flags);
  return res.data;
}

export async function fetchBestSellingSuggestions(limit?: number) {
  const res = await clientApi.get(endpoints.products.bestSellingSuggestions, {
    params: limit ? { limit } : undefined,
  });
  return res.data;
}
