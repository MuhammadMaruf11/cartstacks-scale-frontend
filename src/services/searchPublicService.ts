import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

// Client-side product search for the storefront header. It MUST use the PUBLIC
// product-list route (GET /products/public): `endpoints.products.list`
// (GET /products) is the admin list — guarded by @Roles(SUPER_ADMIN, ADMIN,
// STAFF) + `products.view` — so calling it as a visitor/customer returned
// 403 Forbidden. The public route only returns active + published products in
// the lightweight public shape (same `search` param, same {data, meta} format).
export const searchProducts = async (query: string) => {
  if (!query.trim()) return [];
  const { data } = await clientApi.get(endpoints.products.publicList, {
    params: { search: query, limit: 8 },
  });
  return data?.data?.data ?? data?.data ?? [];
};
