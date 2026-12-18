import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { apiErrorMessage } from "@/lib/apiError";

// PRODUCT & CATALOG PHASE, section C3 · BRAND & SHOP ECOSYSTEM (Prompt 4.0)
export interface Brand {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo: string | null;
  isActive: boolean;
  seoTitle?: string | null;
  seoDescription?: string | null;
  seoKeywords?: string[];
  seoImage?: string | null;
  canonicalUrl?: string | null;
  createdAt?: string;
  updatedAt?: string;
  _count?: { products: number; stores: number };
  /** (detail only) ACTIVE shops carrying the brand — 0 means no public page. */
  activeShopCount?: number;
}

/** Fields accepted by POST/PATCH /brands. "" clears an optional field. */
export interface BrandPayload {
  name: string;
  slug?: string;
  description?: string;
  logo?: string;
  isActive?: boolean;
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string[];
  seoImage?: string;
  canonicalUrl?: string;
}

export interface BrandListParams {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
  sortBy?: "name" | "newest" | "oldest" | "updated" | "products" | "shops";
  /** comma-separated brand ids (label resolution for pickers) */
  ids?: string;
  /** comma-separated shop ids: only brands carried by ALL of them */
  storeIds?: string;
}

const brandService = {
  list: async (params?: BrandListParams) => {
    const { data } = await clientApi.get(endpoints.brands.list, { params });
    return data;
  },
  listPublic: async () => {
    const { data } = await clientApi.get(endpoints.brands.publicList);
    return data;
  },
  create: async (payload: BrandPayload) => {
    const { data } = await clientApi.post(endpoints.brands.create, payload);
    return data;
  },
  update: async (id: string, payload: Partial<BrandPayload>) => {
    const { data } = await clientApi.patch(endpoints.brands.update(id), payload);
    return data;
  },
  remove: async (id: string) => {
    const { data } = await clientApi.delete(endpoints.brands.delete(id));
    return data;
  },
};

export const useBrands = (params?: BrandListParams) =>
  useQuery({ queryKey: ["brands", params], queryFn: () => brandService.list(params) });

export const usePublicBrands = () =>
  useQuery({ queryKey: ["brands", "public"], queryFn: brandService.listPublic, staleTime: 60_000 });

export const useCreateBrand = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: brandService.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["brands"] });
      toast.success("Brand created");
    },
    onError: (err: unknown) => toast.error(apiErrorMessage(err, "Failed to create brand")),
  });
};

export const useUpdateBrand = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<BrandPayload> }) =>
      brandService.update(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["brands"] });
      // product payloads / pickers embed the brand
      qc.invalidateQueries({ queryKey: ["shop-catalog-options"] });
      toast.success("Brand updated");
    },
    onError: (err: unknown) => toast.error(apiErrorMessage(err, "Failed to update brand")),
  });
};

// DEACTIVATES — never deletes the brand or detaches its products.
export const useDeleteBrand = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: brandService.remove,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["brands"] });
      toast.success("Brand deactivated");
    },
    onError: (err: unknown) => toast.error(apiErrorMessage(err, "Failed to deactivate brand")),
  });
};
