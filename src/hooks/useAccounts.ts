import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

// ADMIN VS STAFF ACCOUNT MANAGEMENT (section 11) — this backend endpoint
// (UsersController) already existed; there was previously no frontend admin
// page consuming it at all.
export interface AdminAccount {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string; // legacy enum, kept for display/back-compat
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  rbacUserRoles: { role: { id: string; name: string; isSystem: boolean } }[];
}

const accountsService = {
  list: async (params?: { page?: number; limit?: number; search?: string }) => {
    const { data } = await clientApi.get(endpoints.users.list, { params });
    return data;
  },
  create: async (payload: { name: string; email: string; password: string; role?: string }) => {
    const { data } = await clientApi.post(endpoints.users.create, payload);
    return data;
  },
  update: async (id: string, payload: Partial<{ isActive: boolean; name: string; phone: string }>) => {
    const { data } = await clientApi.patch(endpoints.users.update(id), payload);
    return data;
  },
  remove: async (id: string) => {
    const { data } = await clientApi.delete(endpoints.users.delete(id));
    return data;
  },
};

export const useAccounts = (params?: { page?: number; limit?: number; search?: string }) =>
  useQuery({
    queryKey: ["accounts", params],
    queryFn: () => accountsService.list(params),
  });

export const useCreateAccount = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: accountsService.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["accounts"] });
      toast.success("Account created");
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || "Failed to create account"),
  });
};

export const useUpdateAccount = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Parameters<typeof accountsService.update>[1] }) =>
      accountsService.update(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["accounts"] });
      toast.success("Account updated");
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || "Failed to update account"),
  });
};

export const useDeactivateAccount = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: accountsService.remove,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["accounts"] });
      toast.success("Account deactivated");
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || "Failed to deactivate account"),
  });
};
