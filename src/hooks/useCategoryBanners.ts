/* eslint-disable @typescript-eslint/no-explicit-any */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { categoryBannersService } from "@/services/categoryBannersService";
import toast from "react-hot-toast";

export const useCategoryBanners = (params?: { page?: number; limit?: number }) =>
  useQuery({ queryKey: ["category-banners", params], queryFn: () => categoryBannersService.getAll(params) });

export const useCategoryBanner = (id: string, options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: ["category-banners", id],
    queryFn: () => categoryBannersService.getById(id),
    enabled: options?.enabled ?? !!id,
  });

export const useCreateCategoryBanner = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: categoryBannersService.create,
    onSuccess: () => {
      toast.success("Category banner created successfully!");
      qc.invalidateQueries({ queryKey: ["category-banners"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to create category banner"),
  });
};

export const useUpdateCategoryBanner = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: categoryBannersService.update,
    onSuccess: () => {
      toast.success("Category banner updated successfully!");
      qc.invalidateQueries({ queryKey: ["category-banners"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to update category banner"),
  });
};

export const useDeleteCategoryBanner = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: categoryBannersService.delete,
    onSuccess: () => {
      toast.success("Category banner deleted successfully!");
      qc.invalidateQueries({ queryKey: ["category-banners"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to delete category banner"),
  });
};
