"use client";

import { useQuery } from "@tanstack/react-query";
import { accountService } from "@/services/accountService";

export function useCustomerSession(options: { enabled?: boolean } = {}) {
  const session = useQuery({
    queryKey: ["account", "profile"],
    queryFn: accountService.getProfile,
    retry: false,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    enabled: options.enabled ?? true,
  });

  const user = session.data?.data ?? session.data;
  const valid = !!user?.id && user.role === "CUSTOMER";
  return {
    isLoggedIn: valid,
    customerId: valid ? user.id as string : null,
    user: valid ? user : null,
    isForbidden: !!user?.id && !valid,
    isLoading: session.isPending,
    error: session.error,
    refetch: session.refetch,
  };
}
