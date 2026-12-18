/* eslint-disable @typescript-eslint/no-explicit-any */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { refreshStorefrontPromotions } from "@/services/storefrontCache";
import { campaignService } from "@/services/campaignService";
import toast from "react-hot-toast";
import { overlapSaveWarning } from "@/app/admin/settings/(page-settings)/campaign/_components/campaignOverlap";
import { deleteErrorMessage, deleteSuccessMessage } from "@/app/admin/settings/(page-settings)/campaign/_components/campaignDelete";

export const useCampaigns = (params?: { page?: number; limit?: number; search?: string; status?: string }) =>
  useQuery({ queryKey: ["campaigns", params], queryFn: () => campaignService.getAll(params) });

export const useCampaignDetail = (id: string, options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: ["campaigns", id],
    queryFn: () => campaignService.getById(id),
    enabled: options?.enabled ?? !!id,
  });

export const useCreateCampaign = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: campaignService.create,
    onSuccess: (res: any) => {
      refreshStorefrontPromotions(); // storefront shows the change now, not after the cache window
      toast.success("Campaign created successfully!");
      const warn = overlapSaveWarning(res?.data?.name, res?.data?.overlaps); // 06C: advisory only, the save already succeeded
      if (warn) toast(warn, { icon: "⚠️", duration: 8000 });
      qc.invalidateQueries({ queryKey: ["campaigns"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to create campaign"),
  });
};

export const useUpdateCampaign = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: campaignService.update,
    onSuccess: (res: any) => {
      refreshStorefrontPromotions(); // storefront shows the change now, not after the cache window
      toast.success("Campaign updated successfully!");
      const warn = overlapSaveWarning(res?.data?.name, res?.data?.overlaps); // 06C: advisory only, the save already succeeded
      if (warn) toast(warn, { icon: "⚠️", duration: 8000 });
      qc.invalidateQueries({ queryKey: ["campaigns"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to update campaign"),
  });
};

export const useDeleteCampaign = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: campaignService.delete,
    onSuccess: (res: any) => {
      refreshStorefrontPromotions(); // storefront shows the change now, not after the cache window
      const r = res?.data ?? res;
      toast.success(deleteSuccessMessage(r?.name, r?.unlinkedProducts));
      qc.invalidateQueries({ queryKey: ["campaigns"] });
    },
    onError: (e: any) => toast.error(deleteErrorMessage(e)),
  });
};
