/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { apiErrorMessage } from "@/lib/apiError";

// SHOP ECOSYSTEM (Prompt 3.2) — admin hooks for the Shop ↔ Product /
// Category / Brand relationships. Server rules live in the backend's
// StoreRelationsService; the UI only reflects them (a 409 carries a readable
// message and, for product assignment, `canAutoAssociate`).

export interface ShopDetail {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo: string | null;
  coverImage: string | null;
  bannerImage: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  seoKeywords?: string[];
  seoImage?: string | null;
  canonicalUrl?: string | null;
  sortOrder: number;
  isActive: boolean;
  _count?: { products: number; categories: number; brands: number };
  /** active categories the shop covers: linked nodes + all descendants (any depth) */
  coveredCategoryCount?: number;
  categories?: { id: string; name: string; slug: string; parentId: string | null; isActive: boolean }[];
  brands?: { id: string; name: string; slug: string; logo: string | null; isActive: boolean }[];
}

export interface LinkedShop {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  logo: string | null;
  productCount?: number;
}

// Kept as the module's public name; unwraps the nested error body (see lib/apiError).
export interface ShopListParams {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
  sortBy?: "manual" | "name" | "newest" | "oldest" | "updated" | "products";
  ids?: string;
}

export const apiMessage = (err: any, fallback: string) => apiErrorMessage(err, fallback);

const unwrap = (res: any) => res?.data ?? res;

// ---------------------------------------------------------------- shop detail
export const useShopDetail = (id?: string) =>
  useQuery({
    queryKey: ["stores", "detail", id],
    queryFn: async () => unwrap((await clientApi.get(endpoints.stores.detail(id as string))).data) as ShopDetail,
    enabled: !!id,
  });

export const useShopsList = (params?: ShopListParams) =>
  useQuery({
    queryKey: ["stores", "admin-list", params],
    queryFn: async () => (await clientApi.get(endpoints.stores.list, { params })).data,
  });

// ------------------------------------------------------- shop <-> relations
const invalidateShops = (qc: ReturnType<typeof useQueryClient>) => {
  qc.invalidateQueries({ queryKey: ["stores"] });
  qc.invalidateQueries({ queryKey: ["shop-products"] });
  qc.invalidateQueries({ queryKey: ["shop-catalog-options"] });
  qc.invalidateQueries({ queryKey: ["entity-stores"] });
  // brand detail shows shop counts / "has a public page" derived from the links
  qc.invalidateQueries({ queryKey: ["brands"] });
  qc.invalidateQueries({ queryKey: ["entity-select"] });
};

export const useSetShopCategories = (shopId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (categoryIds: string[]) =>
      (await clientApi.put(endpoints.stores.categories(shopId), { categoryIds })).data,
    onSuccess: () => {
      invalidateShops(qc);
      toast.success("Shop categories updated");
    },
    onError: (e: any) => toast.error(apiMessage(e, "Failed to update shop categories")),
  });
};

export const useSetShopBrands = (shopId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (brandIds: string[]) =>
      (await clientApi.put(endpoints.stores.brands(shopId), { brandIds })).data,
    onSuccess: () => {
      invalidateShops(qc);
      toast.success("Shop brands updated");
    },
    onError: (e: any) => toast.error(apiMessage(e, "Failed to update shop brands")),
  });
};

// -------------------------------------------------------------- shop products
export const useShopProducts = (shopId: string, params: { page?: number; limit?: number; search?: string }) =>
  useQuery({
    queryKey: ["shop-products", shopId, params],
    queryFn: async () => (await clientApi.get(endpoints.stores.products(shopId), { params })).data,
    enabled: !!shopId,
  });

// Resolves with the server body; a 409 SHOP_RELATION_MISMATCH is surfaced to
// the caller (no toast) so the UI can offer "add with category/brand".
export const useAddShopProducts = (shopId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { productIds: string[]; autoAssociate?: boolean }) =>
      (await clientApi.post(endpoints.stores.products(shopId), vars)).data,
    onSuccess: () => {
      invalidateShops(qc);
      toast.success("Products added to the shop");
    },
  });
};

export const useRemoveShopProducts = (shopId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (productIds: string[]) =>
      (await clientApi.post(endpoints.stores.removeProducts(shopId), { productIds })).data,
    onSuccess: () => {
      invalidateShops(qc);
      toast.success("Products removed from the shop");
    },
    onError: (e: any) => toast.error(apiMessage(e, "Failed to remove products")),
  });
};

// ----------------------------------------------- product form: valid options
export interface CatalogOptions {
  categoryIds: string[]; // effective in every selected shop
  pathCategoryIds: string[]; // + ancestors (keeps cascading pickers navigable)
  brandIds: string[];
}

export const useShopCatalogOptions = (storeIds: string[]) => {
  const key = [...storeIds].sort().join(",");
  return useQuery({
    queryKey: ["shop-catalog-options", key],
    queryFn: async () =>
      unwrap(
        (await clientApi.get(endpoints.stores.catalogOptions, { params: { storeIds: key } })).data,
      ) as CatalogOptions,
    enabled: storeIds.length > 0,
    staleTime: 15_000,
  });
};

// -------------------------------------- reverse: from a category / brand page
type EntityKind = "category" | "brand";
const entityUrl = (kind: EntityKind, id: string) =>
  kind === "category" ? endpoints.categories.stores(id) : endpoints.brands.stores(id);

export const useEntityStores = (kind: EntityKind, id?: string) =>
  useQuery({
    queryKey: ["entity-stores", kind, id],
    queryFn: async (): Promise<LinkedShop[]> => {
      // body = { success, data: { data: LinkedShop[] } }
      const body = (await clientApi.get(entityUrl(kind, id as string))).data;
      return body?.data?.data ?? body?.data ?? [];
    },
    enabled: !!id,
  });

export const useSetEntityStores = (kind: EntityKind, id: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (storeIds: string[]) =>
      (await clientApi.put(entityUrl(kind, id), { storeIds })).data,
    onSuccess: () => {
      invalidateShops(qc);
      toast.success(kind === "category" ? "Category shops updated" : "Brand shops updated");
    },
    onError: (e: any) =>
      toast.error(apiMessage(e, `Failed to update ${kind} shops`)),
  });
};
