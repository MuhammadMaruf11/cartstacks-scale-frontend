"use client";

import { deriveOrderAccess } from "@/lib/orderAccess";
import { usePermissions } from "./usePermissions";

// Order permission gating for the admin UI (display only: the backend enforces each key on every route).
export function useOrderAccess() {
  const { hasPermission, isLoading } = usePermissions();
  return { isLoading, ...deriveOrderAccess(hasPermission) };
}
