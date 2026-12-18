/* eslint-disable @typescript-eslint/no-explicit-any */
import { categoryService } from "@/services/categoryService";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

// ক্যাটাগরি লিস্ট ফেচ করার হুক
export const useCategories = (
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    parentId?: string | null;
    rootOnly?: boolean;
  },
  options?: { enabled?: boolean },
) => {
  return useQuery({
    queryKey: ["categories", params],
    queryFn: () => categoryService.getAll(params),
    enabled: options?.enabled ?? true,
    staleTime: 1000 * 60 * 5,
  });
};

// নির্দিষ্ট একটি ক্যাটাগরির ডিটেইলস ফেচ করার হুক
export const useCategoryDetail = (
  id: string,
  options?: { enabled?: boolean },
) => {
  return useQuery({
    queryKey: ["category-detail", id],
    queryFn: () => categoryService.getById(id),
    enabled: (options?.enabled ?? true) && !!id,
    staleTime: 1000 * 60 * 5,
  });
};

// মেনু ফেচ করার হুক
export const useCategoryMenu = (options?: { enabled?: boolean }) => {
  return useQuery({
    queryKey: ["category-menu"],
    queryFn: () => categoryService.getMenu(),
    enabled: options?.enabled ?? true,
    staleTime: 1000 * 60 * 30,
  });
};

// ট্রি স্ট্রাকচার ফেচ করার হুক
export const useCategoryTree = (options?: { enabled?: boolean }) => {
  return useQuery({
    queryKey: ["category-tree"],
    queryFn: () => categoryService.getTree(),
    enabled: options?.enabled ?? true,
    staleTime: 1000 * 60 * 30,
  });
};

// ক্যাটাগরি ক্রিয়েট মিউটেশন হুক (FormData সাপোর্ট সহ)
export const useCreateCategory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (formData: FormData) => categoryService.create(formData),
    onSuccess: () => {
      toast.success("Category created successfully!");
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      queryClient.invalidateQueries({ queryKey: ["category-admin-tree"] });
      queryClient.invalidateQueries({ queryKey: ["category-menu"] });
      queryClient.invalidateQueries({ queryKey: ["category-tree"] });
    },
    onError: (error: any) => {
      const errorMsg =
        error?.response?.data?.message || "Failed to create category.";
      toast.error(errorMsg);
    },
  });
};

// ক্যাটাগরি আপডেট মিউটেশন হুক (FormData সাপোর্ট সহ)
export const useUpdateCategory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, formData }: { id: string; formData: FormData }) =>
      categoryService.update({ id, formData }),
    onSuccess: (_, variables) => {
      toast.success("Category updated successfully!");
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      queryClient.invalidateQueries({ queryKey: ["category-admin-tree"] });
      queryClient.invalidateQueries({
        queryKey: ["category-detail", variables.id],
      });
      queryClient.invalidateQueries({ queryKey: ["category-menu"] });
      queryClient.invalidateQueries({ queryKey: ["category-tree"] });
    },
    onError: (error: any) => {
      const errorMsg =
        error?.response?.data?.message || "Failed to update category.";
      toast.error(errorMsg);
    },
  });
};

// ক্যাটাগরি ডিলিট মিউটেশন হুক
export const useDeleteCategory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => categoryService.delete(id),
    onSuccess: () => {
      toast.success("Category deleted successfully!");
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      queryClient.invalidateQueries({ queryKey: ["category-admin-tree"] });
      queryClient.invalidateQueries({ queryKey: ["category-menu"] });
      queryClient.invalidateQueries({ queryKey: ["category-tree"] });
    },
    onError: (error: any) => {
      const errorMsg =
        error?.response?.data?.message || "Failed to delete category.";
      toast.error(errorMsg);
    },
  });
};

// UNLIMITED CATEGORY TREE (Prompt 3.3) — the whole hierarchy (every category,
// active or not, at ANY depth) with product counts. The single data source for
// category management, parent pickers and the product form's category picker.
export const useCategoryAdminTree = (options?: { enabled?: boolean }) => {
  return useQuery({
    queryKey: ["category-admin-tree"],
    queryFn: () => categoryService.getAdminTree(),
    enabled: options?.enabled ?? true,
    staleTime: 1000 * 30,
  });
};
