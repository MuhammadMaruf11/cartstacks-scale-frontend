/* eslint-disable @typescript-eslint/no-explicit-any */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queriesService } from "@/services/queriesService";
import toast from "react-hot-toast";

export const useQueriesList = (params?: { page?: number; limit?: number }) =>
  useQuery({ queryKey: ["queries", params], queryFn: () => queriesService.getAll(params) });

export const useQueryDetail = (id: string, options?: { enabled?: boolean }) =>
  useQuery({ queryKey: ["queries", id], queryFn: () => queriesService.getById(id), enabled: options?.enabled ?? !!id });

export const useCreateQuery = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: queriesService.create,
    onSuccess: () => {
      toast.success("FAQ added successfully!");
      qc.invalidateQueries({ queryKey: ["queries"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to add FAQ"),
  });
};

export const useUpdateQuery = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: queriesService.update,
    onSuccess: () => {
      toast.success("FAQ updated successfully!");
      qc.invalidateQueries({ queryKey: ["queries"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to update FAQ"),
  });
};

export const useDeleteQuery = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: queriesService.delete,
    onSuccess: () => {
      toast.success("FAQ deleted successfully!");
      qc.invalidateQueries({ queryKey: ["queries"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to delete FAQ"),
  });
};
