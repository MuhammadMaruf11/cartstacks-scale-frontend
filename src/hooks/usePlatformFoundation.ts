import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { platformFoundationService } from "@/services/platformFoundationService";

export const useClientFeatureConfig = () =>
  useQuery({
    queryKey: ["platform-features", "client"],
    queryFn: platformFoundationService.getClientFeatures,
    staleTime: 30_000,
    retry: false,
  });

export const usePlatformFeatureConfig = (enabled = true) =>
  useQuery({
    queryKey: ["platform-features", "admin"],
    queryFn: platformFoundationService.getFeatures,
    staleTime: 15_000,
    retry: false,
    enabled,
  });

export const useUpdatePlatformFeatures = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: platformFoundationService.updateFeatures,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["platform-features"] }),
        queryClient.invalidateQueries({ queryKey: ["rbac"] }),
      ]);
    },
  });
};

export const useCredentialStatuses = (enabled = true) =>
  useQuery({
    queryKey: ["integration-credentials", "status"],
    queryFn: platformFoundationService.getCredentialStatuses,
    staleTime: 15_000,
    retry: false,
    enabled,
  });

export const useCredentialMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (action: () => Promise<unknown>) => action(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["integration-credentials"] }),
  });
};
