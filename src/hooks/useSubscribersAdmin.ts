/* eslint-disable @typescript-eslint/no-explicit-any */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { subscribersService } from "@/services/subscribersService";
import toast from "react-hot-toast";

export const useSubscribers = (params?: { page?: number; limit?: number; search?: string }) =>
  useQuery({ queryKey: ["subscribers", params], queryFn: () => subscribersService.getAll(params) });

export const useDeleteSubscriber = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: subscribersService.delete,
    onSuccess: () => {
      toast.success("Subscriber removed successfully!");
      qc.invalidateQueries({ queryKey: ["subscribers"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to remove subscriber"),
  });
};
