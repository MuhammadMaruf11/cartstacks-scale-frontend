import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

// bikubuy RBAC FOUNDATION PHASE — thin service layer over the new /v1/rbac/*
// endpoints, same pattern as every other *Service module in this codebase.

export interface RbacPermission {
  id: string;
  key: string;
  module: string;
  resource: string;
  action: string;
  description: string | null;
  isActive: boolean;
}

export interface RbacRoleSummary {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
  isSystem: boolean;
  createdAt: string;
  updatedAt: string;
  userCount: number;
  permissionCount: number;
}

export interface RbacRoleDetail extends Omit<RbacRoleSummary, "userCount" | "permissionCount"> {
  permissions: RbacPermission[];
}

export interface MyPermissions {
  roles: { id: string; name: string; slug: string; isSystem: boolean }[];
  permissions: string[];
}

export const rbacService = {
  getMyPermissions: async (): Promise<MyPermissions> => {
    const { data } = await clientApi.get(endpoints.rbac.me);
    return data;
  },

  getRoles: async (): Promise<RbacRoleSummary[]> => {
    const { data } = await clientApi.get(endpoints.rbac.roles);
    return data;
  },

  getRole: async (id: string): Promise<RbacRoleDetail> => {
    const { data } = await clientApi.get(endpoints.rbac.roleDetail(id));
    return data;
  },

  createRole: async (payload: {
    name: string;
    description?: string;
    isActive?: boolean;
    permissionIds?: string[];
  }) => {
    const { data } = await clientApi.post(endpoints.rbac.roles, payload);
    return data;
  },

  updateRole: async (
    id: string,
    payload: Partial<{
      name: string;
      description: string;
      isActive: boolean;
      permissionIds: string[];
    }>,
  ) => {
    const { data } = await clientApi.patch(endpoints.rbac.roleDetail(id), payload);
    return data;
  },

  deleteRole: async (id: string) => {
    const { data } = await clientApi.delete(endpoints.rbac.roleDetail(id));
    return data;
  },

  getPermissions: async (): Promise<RbacPermission[]> => {
    const { data } = await clientApi.get(endpoints.rbac.permissions);
    return data;
  },

  setUserRole: async (userId: string, roleId: string) => {
    const { data } = await clientApi.patch(endpoints.rbac.setUserRole(userId), { roleId });
    return data;
  },
};
