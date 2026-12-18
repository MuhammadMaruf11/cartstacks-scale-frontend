"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { apiErrorMessage } from "@/lib/apiError";
import { incompleteCheckoutsService, type IncompleteCheckoutFilters, type IncompleteCheckoutSettings } from "@/services/incompleteCheckoutsService";

const KEY = "incomplete-checkouts";

export const useIncompleteStats = (p: { dateFrom?: string; dateTo?: string }, enabled = true) =>
  useQuery({ queryKey: [KEY, "stats", p], queryFn: () => incompleteCheckoutsService.stats(p), enabled, staleTime: 30_000 });

export const useIncompleteList = (p: IncompleteCheckoutFilters, enabled = true) =>
  useQuery({ queryKey: [KEY, "list", p], queryFn: () => incompleteCheckoutsService.list(p), enabled, staleTime: 15_000, placeholderData: (prev) => prev });

export const useIncompleteDetail = (id: string | null) =>
  useQuery({ queryKey: [KEY, "detail", id], queryFn: () => incompleteCheckoutsService.detail(id as string), enabled: !!id });

export const useIncompleteSettings = (enabled = true) =>
  useQuery({ queryKey: [KEY, "settings"], queryFn: incompleteCheckoutsService.getSettings, enabled });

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

export const useSendCheckoutRecovery = () => useAction<string>(incompleteCheckoutsService.send, "Recovery e-mail queued");
export const useDisableCheckoutRecovery = () => useAction<string>(incompleteCheckoutsService.disable, "Recovery disabled for this checkout");
export const useRetryCheckoutEmail = () => useAction<string>(incompleteCheckoutsService.retryEmail, "E-mail queued for retry");
export const useSaveIncompleteSettings = () => useAction<Partial<IncompleteCheckoutSettings>>(incompleteCheckoutsService.saveSettings, "Settings saved");
