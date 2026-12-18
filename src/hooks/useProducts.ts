/* eslint-disable @typescript-eslint/no-explicit-any */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchAdminProducts,
  fetchProductBySlug,
  createProduct,
  updateProduct,
  deleteProduct,
  updateProductFlags,
  fetchBestSellingSuggestions,
  fetchVariationReferences,
} from "@/services/productService";
import toast from "react-hot-toast";

// প্রোডাক্ট লিস্ট ফেচ করার হুক
export function useProducts(params?: any) {
  return useQuery({
    queryKey: ["products", params],
    queryFn: () => fetchAdminProducts(params),
    staleTime: 1000 * 60 * 5,
  });
}

// সিঙ্গেল প্রোডাক্ট ফেচ করার হুক (Slug দিয়ে)
export function useProductDetail(
  slug: string,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: ["products", slug],
    queryFn: () => fetchProductBySlug(slug),
    enabled: options?.enabled ?? !!slug,
  });
}

// প্রোডাক্ট ক্রিয়েট করার মিউটেশন হুক
export function useCreateProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createProduct,
    onSuccess: () => {
      toast.success("Product created successfully!");
      queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (error: any) => {
      const errorMsg =
        error?.response?.data?.message || "Failed to create product";
      toast.error(errorMsg);
    },
  });
}

// প্রোডাক্ট আপডেট করার মিউটেশন হুক ({ slug, formData } বা { id, formData })
export function useUpdateProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      slug,
      formData,
    }: {
      slug: string;
      formData: FormData | any;
    }) => updateProduct({ slug, formData }),
    onSuccess: (_, variables) => {
      toast.success("Product updated successfully!");
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["products", variables.slug] });
    },
    onError: (error: any) => {
      const errorMsg =
        error?.response?.data?.message || "Failed to update product";
      toast.error(errorMsg);
    },
  });
}

// প্রোডাক্ট ডিলিট করার মিউটেশন হুক
export function useDeleteProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteProduct,
    onSuccess: () => {
      toast.success("Product deleted successfully!");
      queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (error: any) => {
      const errorMsg =
        error?.response?.data?.message || "Failed to delete product";
      toast.error(errorMsg);
    },
  });
}

// PRODUCT TABLE FLAGS (Product & Catalog phase, sections C1/C2) — the
// actual fix for the "Active can't be turned off" bug: the admin form
// never had a control for it, so this table-level toggle (backed by a
// real backend mutation, not local-only state) is the real fix.
export function useUpdateProductFlags() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      flags,
    }: {
      id: string;
      flags: Partial<{
        isActive: boolean;
        isPublished: boolean;
        isNew: boolean;
        isFeatured: boolean;
        isBestSelling: boolean;
      }>;
    }) => updateProductFlags(id, flags),
    onSuccess: () => {
      toast.success("Product updated");
      queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || "Failed to update product");
    },
  });
}

// BEST SELLING MANAGEMENT (section C5)
export function useBestSellingSuggestions(limit?: number) {
  return useQuery({
    queryKey: ["products", "best-selling-suggestions", limit],
    queryFn: () => fetchBestSellingSuggestions(limit),
  });
}

// Purchase / order / cart reference counts per variation of an existing
// product — lets the product form warn (or block) before a bulk delete.
export const useVariationReferences = (productId?: string) =>
  useQuery({
    queryKey: ["variation-references", productId],
    queryFn: () => fetchVariationReferences(productId as string),
    enabled: !!productId,
    staleTime: 30_000,
  });
