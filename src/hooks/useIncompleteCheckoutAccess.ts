"use client";

import { usePermissions } from "./usePermissions";

// Incomplete-checkout permission gating for the admin UI (display only: the backend enforces every key on every route).
export function useIncompleteCheckoutAccess() {
  const { hasPermission, isLoading } = usePermissions();
  return {
    isLoading,
    canView: hasPermission("incomplete_checkouts.view"),
    canManage: hasPermission("incomplete_checkouts.manage"),
    canSend: hasPermission("incomplete_checkouts.send_recovery"),
  };
}
