import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { apiErrorMessage } from "@/lib/apiError";

// Store == Shop / Branch / Business Outlet (see schema.prisma's Store
// model comment). NOT a warehouse/inventory location. PRODUCT & CATALOG
// PHASE, section C3.
export interface StoreEntity {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo: string | null;
  isActive: boolean;
}

/** Fields accepted by POST/PATCH /stores. "" clears an optional field. */
export interface StorePayload {
  name: string;
  slug?: string;
  description?: string;
  logo?: string;
  coverImage?: string;
  bannerImage?: string;
  address?: string;
  phone?: string;
  email?: string;
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string[];
  seoImage?: string;
  canonicalUrl?: string;
  sortOrder?: number;
  isActive?: boolean;
}

export interface StoreListParams {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
  sortBy?: "manual" | "name" | "newest" | "oldest" | "updated" | "products";
  /** comma-separated shop ids (label resolution for pickers) */
  ids?: string;
}

const storeService = {
  list: async (params?: StoreListParams) => {
    const { data } = await clientApi.get(endpoints.stores.list, { params });
    return data;
  },
  listPublic: async () => {
    const { data } = await clientApi.get(endpoints.stores.publicList);
    return data;
  },
  create: async (payload: StorePayload) => {
    const { data } = await clientApi.post(endpoints.stores.create, payload);
    return data;
  },
  update: async (id: string, payload: Partial<StorePayload>) => {
    const { data } = await clientApi.patch(endpoints.stores.update(id), payload);
    return data;
  },
  remove: async (id: string) => {
    const { data } = await clientApi.delete(endpoints.stores.delete(id));
    return data;
  },
};

export const useStores = (params?: StoreListParams) =>
  useQuery({ queryKey: ["stores", params], queryFn: () => storeService.list(params) });

export const usePublicStores = () =>
  useQuery({ queryKey: ["stores", "public"], queryFn: storeService.listPublic, staleTime: 60_000 });

export const useCreateStore = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: storeService.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["stores"] });
      toast.success("Shop created");
    },
    onError: (err: unknown) => toast.error(apiErrorMessage(err, "Failed to create shop")),
  });
};

export const useUpdateStore = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<StorePayload> }) =>
      storeService.update(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["stores"] });
      toast.success("Shop updated");
    },
    onError: (err: unknown) => toast.error(apiErrorMessage(err, "Failed to update shop")),
  });
};

export const useDeleteStore = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: storeService.remove,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["stores"] });
      toast.success("Shop deactivated");
    },
    onError: (err: unknown) => toast.error(apiErrorMessage(err, "Failed to deactivate shop")),
  });
};
