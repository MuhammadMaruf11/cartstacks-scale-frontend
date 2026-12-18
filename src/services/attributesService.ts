import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

export const attributeCategoriesService = {
  getAll: async (params?: { page?: number; limit?: number; search?: string; isActive?: boolean }) => {
    const { data } = await clientApi.get(endpoints.attributeCategories.list, { params });
    return data;
  },
  getById: async (id: string) => {
    const { data } = await clientApi.get(endpoints.attributeCategories.getById(id));
    return data;
  },
  create: async (payload: any) => {
    const { data } = await clientApi.post(endpoints.attributeCategories.create, payload);
    return data;
  },
  update: async ({ id, data: payload }: { id: string; data: any }) => {
    const { data } = await clientApi.patch(endpoints.attributeCategories.update(id), payload);
    return data;
  },
  delete: async (id: string) => {
    const { data } = await clientApi.delete(endpoints.attributeCategories.delete(id));
    return data;
  },
};

export const attributesService = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    attributeCategoryId?: string;
    usage?: string;
    inputType?: string;
    isActive?: boolean;
  }) => {
    const { data } = await clientApi.get(endpoints.attributes.list, { params });
    return data;
  },
  // Everything the product form needs (active attributes + options + group),
  // plus any inactive attributes the product already uses (`includeIds`).
  catalog: async (params?: { search?: string; includeIds?: string }) => {
    const { data } = await clientApi.get(endpoints.attributes.catalog, { params });
    return data;
  },
  getById: async (id: string) => {
    const { data } = await clientApi.get(endpoints.attributes.getById(id));
    return data;
  },
  create: async (payload: any) => {
    const { data } = await clientApi.post(endpoints.attributes.create, payload);
    return data;
  },
  update: async ({ id, data: payload }: { id: string; data: any }) => {
    const { data } = await clientApi.patch(endpoints.attributes.update(id), payload);
    return data;
  },
  delete: async (id: string) => {
    const { data } = await clientApi.delete(endpoints.attributes.delete(id));
    return data;
  },
};
