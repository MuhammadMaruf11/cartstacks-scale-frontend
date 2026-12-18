import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

export const sizeChartService = {
  getAll: async (params?: {
    search?: string;
    page?: number;
    limit?: number;
  }) => {
    const response = await clientApi.get(endpoints.sizeCharts.list, { params });
    return response.data;
  },

  getById: async (id: string) => {
    const response = await clientApi.get(endpoints.sizeCharts.getById(id));
    return response.data;
  },

  create: async (formData: FormData) => {
    const response = await clientApi.post(
      endpoints.sizeCharts.create,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
      },
    );
    return response.data;
  },

  update: async ({ id, formData }: { id: string; formData: FormData }) => {
    const response = await clientApi.patch(
      endpoints.sizeCharts.update(id),
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
      },
    );
    return response.data;
  },

  delete: async (id: string) => {
    const response = await clientApi.delete(endpoints.sizeCharts.delete(id));
    return response.data;
  },
};
