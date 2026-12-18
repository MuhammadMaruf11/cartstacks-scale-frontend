/* eslint-disable @typescript-eslint/no-explicit-any */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { settingsService } from "@/services/settingsService";
import toast from "react-hot-toast";

// A single generic hook for every key/value setting (basic info, SEO, social
// links, theme colors, etc.) — they all share the same backend shape.
export const useSiteSetting = (key: string) =>
  useQuery({
    queryKey: ["settings", key],
    queryFn: () => settingsService.getByKey(key),
    staleTime: 1000 * 60,
    retry: false, // a 404 just means the setting hasn't been saved yet
  });

// Used by public/unauthenticated storefront components (Header, Footer,
// popup, etc.) — hits the allowlisted public route instead of the
// admin-only one, since anonymous visitors have no auth token.
export const usePublicSiteSetting = (key: string) =>
  useQuery({
    queryKey: ["public-settings", key],
    queryFn: () => settingsService.getPublicByKey(key),
    staleTime: 1000 * 60,
    retry: false,
  });

export const useSaveSiteSetting = (key: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (value: Record<string, unknown>) =>
      settingsService.upsert({ key, value }),
    onSuccess: (_result, value) => {
      toast.success("Settings updated successfully!");
      if (key === "theme_colors") {
        // The global toaster may stay mounted in the root layout while the
        // admin route changes to the storefront. Seed its existing public
        // settings query from the confirmed save before marking it stale.
        queryClient.setQueryData(["public-settings", key], {
          success: true,
          data: { key, value },
        });
      }
      queryClient.invalidateQueries({ queryKey: ["settings", key] });
      // the storefront (same browser / preview) reads the public key: refresh it too
      queryClient.invalidateQueries({ queryKey: ["public-settings", key] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || "Failed to update settings");
    },
  });
};
