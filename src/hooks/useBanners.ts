/* eslint-disable @typescript-eslint/no-explicit-any */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { bannersService } from "@/services/bannersService";
import toast from "react-hot-toast";

export const useBanners = (params?: { page?: number; limit?: number }) =>
  useQuery({ queryKey: ["banners", params], queryFn: () => bannersService.getAll(params) });

export const useBanner = (id: string, options?: { enabled?: boolean }) =>
  useQuery({ queryKey: ["banners", id], queryFn: () => bannersService.getById(id), enabled: options?.enabled ?? !!id });

export const useCreateBanner = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: bannersService.create,
    onSuccess: () => {
      toast.success("Banner created successfully!");
      qc.invalidateQueries({ queryKey: ["banners"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to create banner"),
  });
};

export const useUpdateBanner = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: bannersService.update,
    onSuccess: () => {
      toast.success("Banner updated successfully!");
      qc.invalidateQueries({ queryKey: ["banners"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to update banner"),
  });
};

export const useDeleteBanner = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: bannersService.delete,
    onSuccess: () => {
      toast.success("Banner deleted successfully!");
      qc.invalidateQueries({ queryKey: ["banners"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to delete banner"),
  });
};
