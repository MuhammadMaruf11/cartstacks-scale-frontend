/* eslint-disable @typescript-eslint/no-explicit-any */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { deliveryChargeService } from "@/services/deliveryChargeService";
import toast from "react-hot-toast";

export const useDeliveryCharges = (params?: { page?: number; limit?: number }) =>
  useQuery({ queryKey: ["delivery-charge", params], queryFn: () => deliveryChargeService.getAll(params) });

export const useCreateDeliveryCharge = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deliveryChargeService.create,
    onSuccess: () => {
      toast.success("Delivery zone added successfully!");
      qc.invalidateQueries({ queryKey: ["delivery-charge"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to add delivery zone"),
  });
};

export const useUpdateDeliveryCharge = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deliveryChargeService.update,
    onSuccess: () => {
      toast.success("Delivery zone updated successfully!");
      qc.invalidateQueries({ queryKey: ["delivery-charge"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to update delivery zone"),
  });
};

export const useDeleteDeliveryCharge = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deliveryChargeService.delete,
    onSuccess: () => {
      toast.success("Delivery zone deleted successfully!");
      qc.invalidateQueries({ queryKey: ["delivery-charge"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to delete delivery zone"),
  });
};

export const useDeliveryChargeRules = () =>
  useQuery({ queryKey: ["delivery-charge-rules"], queryFn: deliveryChargeService.getRules });

export const useCreateDeliveryChargeRule = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deliveryChargeService.createRule,
    onSuccess: () => {
      toast.success("Rule added successfully!");
      qc.invalidateQueries({ queryKey: ["delivery-charge-rules"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to add rule"),
  });
};

export const useUpdateDeliveryChargeRule = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deliveryChargeService.updateRule,
    onSuccess: () => {
      toast.success("Rule updated successfully!");
      qc.invalidateQueries({ queryKey: ["delivery-charge-rules"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to update rule"),
  });
};

export const useDeleteDeliveryChargeRule = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deliveryChargeService.deleteRule,
    onSuccess: () => {
      toast.success("Rule deleted successfully!");
      qc.invalidateQueries({ queryKey: ["delivery-charge-rules"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to delete rule"),
  });
};
