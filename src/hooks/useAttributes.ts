/* eslint-disable @typescript-eslint/no-explicit-any */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { attributeCategoriesService, attributesService } from "@/services/attributesService";
import toast from "react-hot-toast";

export const useAttributeCategories = (params?: { page?: number; limit?: number; search?: string; isActive?: boolean }) =>
  useQuery({ queryKey: ["attribute-categories", params], queryFn: () => attributeCategoriesService.getAll(params) });

export const useAttributeCategory = (id: string, options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: ["attribute-categories", id],
    queryFn: () => attributeCategoriesService.getById(id),
    enabled: options?.enabled ?? !!id,
  });

export const useCreateAttributeCategory = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: attributeCategoriesService.create,
    onSuccess: () => {
      toast.success("Attribute category created successfully!");
      qc.invalidateQueries({ queryKey: ["attribute-categories"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to create attribute category"),
  });
};

export const useUpdateAttributeCategory = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: attributeCategoriesService.update,
    onSuccess: () => {
      toast.success("Attribute category updated successfully!");
      qc.invalidateQueries({ queryKey: ["attribute-categories"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to update attribute category"),
  });
};

export const useDeleteAttributeCategory = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: attributeCategoriesService.delete,
    onSuccess: () => {
      toast.success("Attribute category deleted successfully!");
      qc.invalidateQueries({ queryKey: ["attribute-categories"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to delete attribute category"),
  });
};

export const useAttributes = (params?: { page?: number; limit?: number; search?: string; attributeCategoryId?: string; usage?: string; inputType?: string; isActive?: boolean }) =>
  useQuery({ queryKey: ["attributes", params], queryFn: () => attributesService.getAll(params) });

export const useAttribute = (id: string, options?: { enabled?: boolean }) =>
  useQuery({ queryKey: ["attributes", id], queryFn: () => attributesService.getById(id), enabled: options?.enabled ?? !!id });

export const useCreateAttribute = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: attributesService.create,
    onSuccess: () => {
      toast.success("Attribute created successfully!");
      qc.invalidateQueries({ queryKey: ["attributes"] });
      qc.invalidateQueries({ queryKey: ["attribute-catalog"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to create attribute"),
  });
};

export const useUpdateAttribute = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: attributesService.update,
    onSuccess: () => {
      toast.success("Attribute updated successfully!");
      qc.invalidateQueries({ queryKey: ["attributes"] });
      qc.invalidateQueries({ queryKey: ["attribute-catalog"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to update attribute"),
  });
};

export const useDeleteAttribute = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: attributesService.delete,
    onSuccess: () => {
      toast.success("Attribute deleted successfully!");
      qc.invalidateQueries({ queryKey: ["attributes"] });
      qc.invalidateQueries({ queryKey: ["attribute-catalog"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to delete attribute"),
  });
};

// Product-form catalog: active attributes (+ options) and any inactive ones
// the product already uses. One request, cached, shared between the product
// form tabs and the submit-time validation.
export const useAttributeCatalog = (includeIds: string[] = []) => {
  const ids = [...includeIds].sort().join(",");
  return useQuery({
    queryKey: ["attribute-catalog", ids],
    queryFn: () => attributesService.catalog(ids ? { includeIds: ids } : undefined),
    staleTime: 1000 * 30,
  });
};
