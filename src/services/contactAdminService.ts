import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

export const contactMessagesService = {
  getAll: async (params?: { page?: number; limit?: number; isRead?: boolean; search?: string }) => {
    const { data } = await clientApi.get(endpoints.contact.messages, { params });
    return data;
  },
  update: async ({ id, data: payload }: { id: string; data: any }) => {
    const { data } = await clientApi.patch(endpoints.contact.messageDetail(id), payload);
    return data;
  },
  delete: async (id: string) => {
    const { data } = await clientApi.delete(endpoints.contact.messageDetail(id));
    return data;
  },
};

export const contactAddressesService = {
  getAll: async () => {
    const { data } = await clientApi.get(endpoints.contact.addresses);
    return data;
  },
  getById: async (id: string) => {
    const { data } = await clientApi.get(endpoints.contact.addressDetail(id));
    return data;
  },
  create: async (payload: any) => {
    const { data } = await clientApi.post(endpoints.contact.addresses, payload);
    return data;
  },
  update: async ({ id, data: payload }: { id: string; data: any }) => {
    const { data } = await clientApi.patch(endpoints.contact.addressDetail(id), payload);
    return data;
  },
  delete: async (id: string) => {
    const { data } = await clientApi.delete(endpoints.contact.addressDetail(id));
    return data;
  },
};

export const contactFormFieldsService = {
  getAll: async () => {
    const { data } = await clientApi.get(endpoints.contactFormFields.list);
    return data;
  },
  getById: async (id: string) => {
    const { data } = await clientApi.get(endpoints.contactFormFields.detail(id));
    return data;
  },
  create: async (payload: any) => {
    const { data } = await clientApi.post(endpoints.contactFormFields.create, payload);
    return data;
  },
  update: async ({ id, data: payload }: { id: string; data: any }) => {
    const { data } = await clientApi.patch(endpoints.contactFormFields.update(id), payload);
    return data;
  },
  delete: async (id: string) => {
    const { data } = await clientApi.delete(endpoints.contactFormFields.delete(id));
    return data;
  },
};
