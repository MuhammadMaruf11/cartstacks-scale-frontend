"use client";

import { usePermissions } from "./usePermissions";

// Display gating only (the backend enforces visitor_analytics.view on every route). The Staff role does not hold it by default.
export function useVisitorAnalyticsAccess() {
  const { hasPermission, isLoading } = usePermissions();
  return { isLoading, canView: hasPermission("visitor_analytics.view") };
}
