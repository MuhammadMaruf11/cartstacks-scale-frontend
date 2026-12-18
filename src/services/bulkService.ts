/* eslint-disable @typescript-eslint/no-explicit-any */
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import type { BulkOutcome, BulkSummary } from "@/lib/bulkSelection";

export interface BulkItemResult {
  id: string;
  label?: string;
  outcome: BulkOutcome;
  reason?: string;
  from?: string;
  to?: string;
}

export interface BulkResult {
  dryRun: boolean;
  requested: number;
  processed: number;
  duplicatesIgnored: number;
  summary: BulkSummary;
  results: BulkItemResult[];
}

export type ProductFlagChange = Partial<{
  isActive: boolean;
  isPublished: boolean;
  isNew: boolean;
  isFeatured: boolean;
  isBestSelling: boolean;
}>;

// 11EG: every status the single-order path offers except PENDING (reopening a finished order stays a single-order action).
export type BulkOrderTarget =
  | "CONFIRMED" | "PROCESSING" | "READY_TO_SHIP" | "SHIPPED" | "COMPLETED" | "CANCELLED" | "FAILED_DELIVERY" | "RETURNED" | "REFUNDED";

const unwrap = (res: { data?: { data?: BulkResult } & BulkResult }): BulkResult =>
  (res.data?.data ?? res.data) as BulkResult;

export async function bulkProductFlags(ids: string[], flags: ProductFlagChange, dryRun: boolean) {
  return unwrap(await clientApi.post(endpoints.products.bulkFlags, { ids, flags, dryRun }));
}

export async function bulkProductCategory(ids: string[], categoryId: string, dryRun: boolean) {
  return unwrap(await clientApi.post(endpoints.products.bulkCategory, { ids, categoryId, dryRun }));
}

export async function bulkProductDelete(ids: string[], dryRun: boolean) {
  return unwrap(await clientApi.post(endpoints.products.bulkDelete, { ids, dryRun }));
}

export async function bulkOrderStatus(ids: string[], status: BulkOrderTarget, dryRun: boolean) {
  return unwrap(await clientApi.post(endpoints.orders.bulkStatus, { ids, status, dryRun }));
}

// ---- 11EG: payment / edit / delete / restore / export ------------------------------------------------------------------
export async function bulkOrderPayment(ids: string[], status: "PAID" | "UNPAID", dryRun: boolean) {
  return unwrap(await clientApi.post(endpoints.orders.bulkPayment, { ids, status, dryRun }));
}

export type BulkOrderEditChanges = Partial<{
  sourcePlatform: string;
  deliveryCharge: number;
  discountAmount: number;
  paymentMethod: string;
  externalStatus: string;
  externalPaymentStatus: string;
}>;

export async function bulkOrderEdit(ids: string[], changes: BulkOrderEditChanges, dryRun: boolean) {
  return unwrap(await clientApi.post(endpoints.orders.bulkEdit, { ids, changes, dryRun }));
}

export async function bulkOrderDelete(ids: string[], reason: string | undefined, dryRun: boolean) {
  return unwrap(await clientApi.post(endpoints.orders.bulkDelete, { ids, ...(reason ? { reason } : {}), dryRun }));
}

export async function bulkOrderRestore(ids: string[], dryRun: boolean) {
  return unwrap(await clientApi.post(endpoints.orders.bulkRestore, { ids, dryRun }));
}

export interface OrderExportFilter {
  search?: string;
  status?: string;
  paymentStatus?: string;
  paymentMethod?: string;
  source?: string;
  sourcePlatform?: string;
  platform?: string;
  sku?: string; // 11EK
  dateFrom?: string;
  dateTo?: string;
}

/** CSV of the selected orders (ids) or of every order matching the list filters (filter). Saved through a Blob download. */
export async function exportOrdersCsv(target: { ids: string[] } | { filter: OrderExportFilter }): Promise<{ fileName: string; exported: number; skipped: number }> {
  let res;
  try {
    res = await clientApi.post(endpoints.orders.bulkExport, target, { responseType: "blob" });
  } catch (err: any) {
    // an error body arrives as a Blob (responseType blob): turn it back into the JSON the error helpers understand
    const data = err?.response?.data;
    if (data instanceof Blob) {
      try {
        err.response.data = JSON.parse(await data.text());
      } catch {
        /* keep the original error */
      }
    }
    throw err;
  }
  const disposition: string = (res.headers?.["content-disposition"] as string) ?? "";
  const fileName = /filename="?([^";]+)"?/i.exec(disposition)?.[1] ?? "orders-export.csv";
  const blob = new Blob([res.data as BlobPart], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return {
    fileName,
    exported: Number(res.headers?.["x-orders-exported"] ?? 0),
    skipped: Number(res.headers?.["x-orders-skipped"] ?? 0),
  };
}
