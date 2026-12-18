import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

export const categoryService = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    parentId?: string | null;
    rootOnly?: boolean;
  }) => {
    const response = await clientApi.get(endpoints.categories.list, { params });
    return response.data;
  },

  getById: async (id: string) => {
    const response = await clientApi.get(endpoints.categories.detail(id));
    return response.data;
  },

  create: async (formData: FormData) => {
    const response = await clientApi.post(
      endpoints.categories.create,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
      },
    );
    return response.data;
  },

  update: async ({ id, formData }: { id: string; formData: FormData }) => {
    const response = await clientApi.patch(
      endpoints.categories.update(id),
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
      },
    );
    return response.data;
  },

  delete: async (id: string) => {
    const response = await clientApi.delete(endpoints.categories.delete(id));
    return response.data;
  },

  getMenu: async () => {
    const response = await clientApi.get(endpoints.categories.menu);
    return response.data;
  },

  getTree: async () => {
    const response = await clientApi.get(endpoints.categories.tree);
    return response.data;
  },

  // Every category (any depth, any status) as a nested tree + product counts.
  getAdminTree: async () => {
    const response = await clientApi.get(endpoints.categories.adminTree);
    return response.data;
  },
};
