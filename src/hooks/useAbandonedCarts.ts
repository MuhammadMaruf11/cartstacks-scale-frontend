"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { apiErrorMessage } from "@/lib/apiError";
import { abandonedCartsService, type AbandonedCartFilters } from "@/services/abandonedCartsService";

const KEY = "abandoned-carts";

export const useAbandonedStats = (p: { dateFrom?: string; dateTo?: string }, enabled = true) =>
  useQuery({ queryKey: [KEY, "stats", p], queryFn: () => abandonedCartsService.stats(p), enabled, staleTime: 30_000 });

export const useAbandonedList = (p: AbandonedCartFilters, enabled = true) =>
  useQuery({ queryKey: [KEY, "list", p], queryFn: () => abandonedCartsService.list(p), enabled, staleTime: 15_000, placeholderData: (prev) => prev });

export const useAbandonedDetail = (id: string | null) =>
  useQuery({ queryKey: [KEY, "detail", id], queryFn: () => abandonedCartsService.detail(id as string), enabled: !!id });

export const useAbandonedSettings = (enabled = true) =>
  useQuery({ queryKey: [KEY, "settings"], queryFn: abandonedCartsService.getSettings, enabled });

function useAction<T>(fn: (arg: T) => Promise<unknown>, ok: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      toast.success(ok);
      qc.invalidateQueries({ queryKey: [KEY] });
    },
    onError: (e) => toast.error(apiErrorMessage(e, "Action failed")),
  });
}

export const useSendRecovery = () => useAction<string>(abandonedCartsService.send, "Recovery e-mail queued");
export const useDisableRecovery = () => useAction<string>(abandonedCartsService.disable, "Recovery disabled for this cart");
export const useRetryRecoveryEmail = () => useAction<string>(abandonedCartsService.retryEmail, "E-mail queued for retry");
export const useSaveAbandonedSettings = () => useAction<Partial<import("@/services/abandonedCartsService").AbandonedCartSettings>>(abandonedCartsService.saveSettings, "Settings saved");
