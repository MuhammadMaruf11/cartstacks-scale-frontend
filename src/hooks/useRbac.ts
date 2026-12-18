/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { rbacService } from "@/services/rbacService";

// Cached same as any other admin reference data — react-query's own cache
// is enough here (the backend additionally caches the *resolved*
// permission set in Redis — see PermissionsService — so this is not the
// only layer of caching, just the client-side one).
export const useMyPermissions = (enabled = true) =>
  useQuery({
    queryKey: ["rbac", "me"],
    queryFn: async () => {
      const res: any = await rbacService.getMyPermissions();
      return res?.data ?? res;
    },
    staleTime: 60_000,
    enabled,
  });

export const useRoles = () =>
  useQuery({
    queryKey: ["rbac", "roles"],
    queryFn: async () => {
      const res: any = await rbacService.getRoles();
      return Array.isArray(res) ? res : (res?.data ?? []);
    },
  });

export const useRole = (id?: string) =>
  useQuery({
    queryKey: ["rbac", "roles", id],
    queryFn: async () => {
      const res: any = await rbacService.getRole(id as string);
      return res?.data ?? res;
    },
    enabled: !!id,
  });

export const usePermissionsCatalog = () =>
  useQuery({
    queryKey: ["rbac", "permissions"],
    queryFn: async () => {
      const res: any = await rbacService.getPermissions();
      return Array.isArray(res) ? res : (res?.data ?? []);
    },
    staleTime: 60_000,
  });

export const useCreateRole = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: rbacService.createRole,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rbac", "roles"] });
      toast.success("Role created");
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || "Failed to create role");
    },
  });
};

export const useUpdateRole = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Parameters<typeof rbacService.updateRole>[1];
    }) => rbacService.updateRole(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rbac", "roles"] });
      toast.success("Role updated");
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || "Failed to update role");
    },
  });
};

export const useDeleteRole = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: rbacService.deleteRole,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rbac", "roles"] });
      toast.success("Role deleted");
    },
    onError: (err: any) => {
      // Deliberately surfaced verbatim — RolesService throws a specific,
      // readable "N user(s) are still assigned" message for this exact
      // case (see section 9's "do not silently orphan users").
      toast.error(err?.response?.data?.message || "Failed to delete role");
    },
  });
};

export const useSetUserRole = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, roleId }: { userId: string; roleId: string }) =>
      rbacService.setUserRole(userId, roleId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rbac", "roles"] });
      qc.invalidateQueries({ queryKey: ["accounts"] });
      toast.success("Role assigned");
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || "Failed to assign role");
    },
  });
};
