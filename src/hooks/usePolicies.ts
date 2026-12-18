/* eslint-disable @typescript-eslint/no-explicit-any */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { policiesService } from "@/services/policiesService";
import toast from "react-hot-toast";

export const usePolicies = () => useQuery({ queryKey: ["policies"], queryFn: () => policiesService.getAll() });

export const usePolicy = (id: string, options?: { enabled?: boolean }) =>
  useQuery({ queryKey: ["policies", id], queryFn: () => policiesService.getById(id), enabled: options?.enabled ?? !!id });

export const useCreatePolicy = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: policiesService.create,
    onSuccess: () => {
      toast.success("Policy created successfully!");
      qc.invalidateQueries({ queryKey: ["policies"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to create policy"),
  });
};

export const useUpdatePolicy = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: policiesService.update,
    onSuccess: () => {
      toast.success("Policy updated successfully!");
      qc.invalidateQueries({ queryKey: ["policies"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to update policy"),
  });
};

export const useDeletePolicy = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: policiesService.delete,
    onSuccess: () => {
      toast.success("Policy deleted successfully!");
      qc.invalidateQueries({ queryKey: ["policies"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to delete policy"),
  });
};
