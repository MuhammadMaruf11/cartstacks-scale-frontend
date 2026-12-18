/* eslint-disable @typescript-eslint/no-explicit-any */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { refreshStorefrontPromotions } from "@/services/storefrontCache";
import { flashSaleService } from "@/services/flashSaleService";
import toast from "react-hot-toast";

export const useFlashSales = (params?: { page?: number; limit?: number }) =>
  useQuery({ queryKey: ["flash-sale", params], queryFn: () => flashSaleService.getAll(params) });

export const useFlashSaleDetail = (id: string, options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: ["flash-sale", id],
    queryFn: () => flashSaleService.getById(id),
    enabled: options?.enabled ?? !!id,
  });

export const useCreateFlashSale = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: flashSaleService.create,
    onSuccess: () => {
      refreshStorefrontPromotions(); // storefront shows the change now, not after the cache window
      toast.success("Flash sale created successfully!");
      qc.invalidateQueries({ queryKey: ["flash-sale"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to create flash sale"),
  });
};

export const useUpdateFlashSale = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: flashSaleService.update,
    onSuccess: () => {
      refreshStorefrontPromotions(); // storefront shows the change now, not after the cache window
      toast.success("Flash sale updated successfully!");
      qc.invalidateQueries({ queryKey: ["flash-sale"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to update flash sale"),
  });
};

export const useDeleteFlashSale = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: flashSaleService.delete,
    onSuccess: () => {
      refreshStorefrontPromotions(); // storefront shows the change now, not after the cache window
      toast.success("Flash sale deleted successfully!");
      qc.invalidateQueries({ queryKey: ["flash-sale"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to delete flash sale"),
  });
};
