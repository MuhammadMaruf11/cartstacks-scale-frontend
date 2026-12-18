"use client";

import { useAdminSession } from "@/hooks/useAdminSession";

/** Display-only role hint sourced from the authenticated current-user response; server RBAC remains authoritative. */
export function useAdminRoleHint(): string | null {
  const { user } = useAdminSession();
  return typeof user?.role === "string" ? user.role : null;
}
