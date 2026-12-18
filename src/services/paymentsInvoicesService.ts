/* eslint-disable @typescript-eslint/no-explicit-any */
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

export const paymentsService = {
  getAll: async (params?: {
    page?: number;
    limit?: number;
    orderId?: string;
    status?: string;
  }) => {
    const { data } = await clientApi.get(endpoints.payments.list, { params });
    return data;
  },
  update: async ({ id, data: payload }: { id: string; data: any }) => {
    const { data } = await clientApi.patch(
      endpoints.payments.update(id),
      payload,
    );
    return data;
  },
};

export const invoicesService = {
  // Seller block (verified backend config) shared by the invoice print view,
  // the PDF and the storefront footer, so they can never disagree.
  getSeller: async (): Promise<{
    name: string;
    addressLines: string[];
    phone: string | null;
    email: string | null;
  }> => {
    const { data } = await clientApi.get(endpoints.seller);
    return data?.data ?? data;
  },
  // 12C-A-F1: server-side search / filters / sorting / pagination (params built by lib/invoiceList.ts)
  getAll: async (params?: Record<string, string | number>) => {
    const { data } = await clientApi.get(endpoints.invoices.list, { params });
    return data;
  },
  // Orders that can be invoiced now (picker for "Generate invoices"); same server-side list controls.
  getEligibleOrders: async (params?: Record<string, string | number>) => {
    const { data } = await clientApi.get(endpoints.invoices.eligibleOrders, { params });
    return data;
  },
  // Issue invoices for the selected orders (max 50). The response says, per order, created / already existed / skipped / failed.
  generate: async (orderIds: string[]) => {
    const { data } = await clientApi.post(endpoints.invoices.generate, { orderIds });
    return data;
  },
  getById: async (id: string) => {
    const { data } = await clientApi.get(endpoints.invoices.detail(id));
    return data;
  },
  create: async (payload: any) => {
    const { data } = await clientApi.post(endpoints.invoices.create, payload);
    return data;
  },
  getMyByOrder: async (orderId: string) => {
    const { data } = await clientApi.get(endpoints.invoices.myByOrder(orderId));
    return data;
  },
  // `id` may be an invoice id, invoice number or order id (the backend
  // accepts any). A missing id is rejected here, before any request is made.
  downloadPdf: async (id: string, filename?: string) => {
    if (!id) throw new Error("This order has no invoice yet.");
    const { data } = await clientApi.get(endpoints.invoices.pdf(id), { responseType: "blob" });
    triggerBlobDownload(data, filename ?? `invoice-${id}.pdf`);
    return true;
  },

  downloadMyPdf: async (orderId: string, filename?: string) => {
    if (!orderId) throw new Error("This order has no invoice yet.");
    const { data } = await clientApi.get(endpoints.invoices.myPdf(orderId), { responseType: "blob" });
    triggerBlobDownload(data, filename ?? `invoice-${orderId}.pdf`);
    return true;
  },
};

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
