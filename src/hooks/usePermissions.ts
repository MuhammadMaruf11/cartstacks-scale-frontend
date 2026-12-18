/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo } from "react";
import { useMyPermissions } from "./useRbac";

export function usePermissions(options: { enabled?: boolean } = {}) {
  const { data: rawData, isLoading, isError, error, refetch } = useMyPermissions(options.enabled ?? true);

  // API রেসপন্সটি সরাসরি অথবা axios-এর `data.data` ফরম্যাটে থাকতে পারে, তা হ্যান্ডেল করার জন্য
  const data = (rawData as any)?.data ?? rawData;

  const permissionSet = useMemo(() => new Set(data?.permissions ?? []), [data]);

  const isSystemUser = useMemo(
    () => (data?.roles ?? []).some((r: any) => r.isSystem),
    [data],
  );

  function hasPermission(key: string) {
    if (isLoading) return false;
    return isSystemUser || permissionSet.has(key);
  }

  function hasAnyPermission(keys: string[]) {
    if (keys.length === 0) return true;
    if (isLoading) return false;
    return isSystemUser || keys.some((k) => permissionSet.has(k));
  }

  function hasAllPermissions(keys: string[]) {
    if (keys.length === 0) return true;
    if (isLoading) return false;
    return isSystemUser || keys.every((k) => permissionSet.has(k));
  }

  return {
    isLoading,
    isError,
    error,
    refetch,
    permissions: data?.permissions ?? [],
    roles: data?.roles ?? [],
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
  };
}
