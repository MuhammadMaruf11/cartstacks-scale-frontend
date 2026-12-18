/* eslint-disable @typescript-eslint/no-explicit-any */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { couponService, type CouponListParams } from "@/services/couponService";
import toast from "react-hot-toast";

export const useCoupons = (params?: CouponListParams) =>
  useQuery({
    queryKey: ["coupons", params],
    queryFn: () => couponService.getAll(params),
    placeholderData: (prev) => prev,
  });

export const useCoupon = (id: string, options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: ["coupons", id],
    queryFn: () => couponService.getById(id),
    enabled: options?.enabled ?? !!id,
    // A 4xx (e.g. 404 "Coupon not found") will not fix itself: show it at once instead of retrying three times.
    retry: (count, err: any) => {
      const st = err?.response?.status;
      return !(typeof st === "number" && st >= 400 && st < 500) && count < 2;
    },
  });

export const useCreateCoupon = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: couponService.create,
    onSuccess: () => {
      toast.success("Coupon created successfully!");
      queryClient.invalidateQueries({ queryKey: ["coupons"] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || "Failed to create coupon"),
  });
};

export const useUpdateCoupon = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: couponService.update,
    onSuccess: () => {
      toast.success("Coupon updated successfully!");
      queryClient.invalidateQueries({ queryKey: ["coupons"] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || "Failed to update coupon"),
  });
};

export const useDeleteCoupon = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: couponService.delete,
    onSuccess: () => {
      toast.success("Coupon deleted successfully!");
      queryClient.invalidateQueries({ queryKey: ["coupons"] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || "Failed to delete coupon"),
  });
};
