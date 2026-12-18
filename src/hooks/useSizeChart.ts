/* eslint-disable @typescript-eslint/no-explicit-any */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { sizeChartService } from "@/services/sizeChartService";
import toast from "react-hot-toast";

export const useSizeCharts = (params?: {
  search?: string;
  page?: number;
  limit?: number;
}) => {
  return useQuery({
    queryKey: ["size-charts", params],
    queryFn: () => sizeChartService.getAll(params),
    staleTime: 1000 * 60 * 5,
  });
};

export const useSizeChartDetail = (
  id: string,
  options?: { enabled?: boolean },
) => {
  return useQuery({
    queryKey: ["size-charts", id],
    queryFn: () => sizeChartService.getById(id),
    enabled: options?.enabled ?? !!id,
    staleTime: 1000 * 60 * 5,
  });
};

export const useCreateSizeChart = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (formData: FormData) => sizeChartService.create(formData),
    onSuccess: () => {
      toast.success("Size chart created successfully!");
      queryClient.invalidateQueries({ queryKey: ["size-charts"] });
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.message || "Failed to create size chart",
      );
    },
  });
};

export const useUpdateSizeChart = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, formData }: { id: string; formData: FormData }) =>
      sizeChartService.update({ id, formData }),
    onSuccess: (_, variables) => {
      toast.success("Size chart updated successfully!");
      queryClient.invalidateQueries({ queryKey: ["size-charts"] });
      queryClient.invalidateQueries({
        queryKey: ["size-charts", variables.id],
      });
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.message || "Failed to update size chart",
      );
    },
  });
};

export const useDeleteSizeChart = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => sizeChartService.delete(id),
    onSuccess: () => {
      toast.success("Size chart deleted successfully!");
      queryClient.invalidateQueries({ queryKey: ["size-charts"] });
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.message || "Failed to delete size chart",
      );
    },
  });
};
