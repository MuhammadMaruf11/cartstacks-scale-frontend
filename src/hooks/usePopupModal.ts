/* eslint-disable @typescript-eslint/no-explicit-any */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { popupModalService } from "@/services/popupModalService";
import toast from "react-hot-toast";

export const usePopupModals = (params?: { page?: number; limit?: number }) =>
  useQuery({ queryKey: ["popup-modal", params], queryFn: () => popupModalService.getAll(params) });

export const usePopupModal = (id: string, options?: { enabled?: boolean }) =>
  useQuery({ queryKey: ["popup-modal", id], queryFn: () => popupModalService.getById(id), enabled: options?.enabled ?? !!id });

export const useCreatePopupModal = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: popupModalService.create,
    onSuccess: () => {
      toast.success("Popup created successfully!");
      qc.invalidateQueries({ queryKey: ["popup-modal"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to create popup"),
  });
};

export const useUpdatePopupModal = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: popupModalService.update,
    onSuccess: () => {
      toast.success("Popup updated successfully!");
      qc.invalidateQueries({ queryKey: ["popup-modal"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to update popup"),
  });
};

export const useDeletePopupModal = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: popupModalService.delete,
    onSuccess: () => {
      toast.success("Popup deleted successfully!");
      qc.invalidateQueries({ queryKey: ["popup-modal"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to delete popup"),
  });
};
