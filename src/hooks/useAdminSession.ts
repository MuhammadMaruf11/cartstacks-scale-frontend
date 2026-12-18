"use client";

import { useQuery } from "@tanstack/react-query";
import { getAuthSession } from "@/services/authService";

export function useAdminSession() {
  const query = useQuery({
    queryKey: ["auth-session", "admin"],
    queryFn: () => getAuthSession("admin"),
    retry: false,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
  const user = query.data?.data ?? query.data;
  const isAdmin = !!user?.id && ["SUPER_ADMIN", "ADMIN", "STAFF"].includes(user.role);
  return { ...query, user: isAdmin ? user : null, isLoggedIn: isAdmin, isForbidden: !!user?.id && !isAdmin };
}
