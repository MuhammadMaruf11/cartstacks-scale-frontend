"use client";

import { usePermissions } from "./usePermissions";

// Abandoned-cart permission gating for the admin UI (display only: the backend enforces every key on every route).
export function useAbandonedCartAccess() {
  const { hasPermission, isLoading } = usePermissions();
  return {
    isLoading,
    canView: hasPermission("abandoned_carts.view"),
    canManage: hasPermission("abandoned_carts.manage"),
    canSend: hasPermission("abandoned_carts.send_recovery"),
  };
}
