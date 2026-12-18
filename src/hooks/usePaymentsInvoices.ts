/* eslint-disable @typescript-eslint/no-explicit-any */
import { apiErrorMessage } from "@/lib/apiError";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  paymentsService,
  invoicesService,
} from "@/services/paymentsInvoicesService";
import toast from "react-hot-toast";

export const usePayments = (params?: {
  page?: number;
  limit?: number;
  orderId?: string;
  status?: string;
}) =>
  useQuery({
    queryKey: ["payments", params],
    queryFn: () => paymentsService.getAll(params),
  });

export const useUpdatePayment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: paymentsService.update,
    onSuccess: () => {
      toast.success("Payment updated successfully!");
      qc.invalidateQueries({ queryKey: ["payments"] });
      qc.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (e: any) =>
      toast.error(e?.response?.data?.message || "Failed to update payment"),
  });
};

export const useInvoiceSeller = () =>
  useQuery({
    queryKey: ["invoice-seller"],
    queryFn: () => invoicesService.getSeller(),
    staleTime: 1000 * 60 * 30, // env-backed, effectively static
  });

export const useInvoices = (params?: Record<string, string | number>) =>
  useQuery({
    queryKey: ["invoices", "list", params],
    queryFn: () => invoicesService.getAll(params),
    // keep the current page on screen while the next one loads (no flicker when typing a search or paging)
    placeholderData: (prev) => prev,
  });

// One invoice with its `view` (the same object the PDF is drawn from) - what the preview shows.
export const useInvoiceDetail = (id?: string | null) =>
  useQuery({
    queryKey: ["invoices", "detail", id],
    queryFn: () => invoicesService.getById(id as string),
    enabled: !!id,
  });

// Orders that can be invoiced now (invoice-issuing status, no invoice yet), server-side searched / filtered / paged.
export const useEligibleInvoiceOrders = (params: Record<string, string | number>, enabled: boolean) =>
  useQuery({
    queryKey: ["invoices", "eligible", params],
    queryFn: () => invoicesService.getEligibleOrders(params),
    enabled,
    placeholderData: (prev) => prev,
  });

export const useGenerateInvoices = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (orderIds: string[]) => invoicesService.generate(orderIds),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["invoices"] });
      qc.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (e: any) => toast.error(apiErrorMessage(e, "Failed to generate invoices")),
  });
};

export const useCreateInvoice = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: invoicesService.create,
    onSuccess: () => {
      toast.success("Invoice generated successfully!");
      qc.invalidateQueries({ queryKey: ["invoices"] });
      qc.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (e: any) =>
      toast.error(e?.response?.data?.message || "Failed to generate invoice"),
  });
};

export const useDownloadInvoicePdf = () =>
  useMutation({
    mutationFn: ({ id, filename }: { id: string; filename: string }) =>
      invoicesService.downloadPdf(id, filename),
    onError: (e: any) =>
      toast.error(apiErrorMessage(e, e?.message || "Failed to download invoice")),
  });

// Customer-facing equivalent — hits the ownership-checked /invoices/my/:orderId/pdf
// route so a customer can only ever download their own invoice.
export const useDownloadMyInvoicePdf = () =>
  useMutation({
    mutationFn: ({
      orderId,
      filename,
    }: {
      orderId: string;
      filename: string;
    }) => invoicesService.downloadMyPdf(orderId, filename),
    onError: (e: any) =>
      toast.error(apiErrorMessage(e, e?.message || "Failed to download invoice")),
  });

// 12CE: the newest email delivery of each invoice on the current page (masked address + status). Needs invoices.view; `enabled` keeps it off otherwise.
export const useInvoiceDeliveries = (invoiceIds: string[], enabled: boolean) =>
  useQuery({
    queryKey: ["invoice-deliveries", invoiceIds],
    queryFn: () => import("@/services/invoiceSendService").then((m) => m.invoiceSendService.deliveries(invoiceIds)),
    enabled: enabled && invoiceIds.length > 0,
    placeholderData: (prev) => prev,
  });
