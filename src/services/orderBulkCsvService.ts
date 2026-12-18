/* eslint-disable @typescript-eslint/no-explicit-any */
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import type { BulkBatch } from "@/lib/orderBulkCsv";

const unwrap = <T,>(d: any): T => (d?.data ?? d) as T;
const E = endpoints.orders.bulkCsv;

export const orderBulkCsvService = {
  preview: async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    const res = await clientApi.post(E.preview, form, { headers: { "Content-Type": "multipart/form-data" } });
    return unwrap<BulkBatch>(res.data);
  },
  list: async (params: { page: number; limit: number }) =>
    unwrap<{ items: BulkBatch[]; total: number }>((await clientApi.get(E.list, { params })).data),
  detail: async (id: string) => unwrap<BulkBatch>((await clientApi.get(E.detail(id))).data),
  revalidate: async (id: string, body: { revision: number; edits?: { rowNumber: number; field: string; value: string }[]; removeRows?: number[] }) =>
    unwrap<BulkBatch>((await clientApi.post(E.revalidate(id), body)).data),
  /** One call executes up to 50 orders; `hasMore` says the UI must call again. */
  confirm: async (id: string) => unwrap<{ batch: BulkBatch; processedThisCall: number; hasMore: boolean }>((await clientApi.post(E.confirm(id))).data),
  retry: async (id: string) => unwrap<{ batch: BulkBatch; processedThisCall: number; hasMore: boolean }>((await clientApi.post(E.retry(id))).data),
  discard: async (id: string) => unwrap<BulkBatch>((await clientApi.post(E.discard(id))).data),

  /** Column-by-column help and what CREATE / UPDATE / DELETE do (served by the same code that parses the file). */
  guide: async () =>
    unwrap<{
      columns: { column: string; required: string; summary: string; example: string }[];
      operations: { operation: string; description: string }[];
      limits: { maxOrders: number; maxFileMb: number };
      examples: Record<string, string>[];
    }>((await clientApi.get(E.guide)).data),

  /** Authenticated CSV download (template, sample, error report, failed rows). */
  download: async (path: string, fallbackName: string) => {
    let res;
    try {
      res = await clientApi.get(path, { responseType: "blob" });
    } catch (err: any) {
      // a failed blob request carries its JSON error as a Blob: read it so the user sees the real reason
      const blob = err?.response?.data;
      if (blob instanceof Blob) {
        try {
          const body = JSON.parse(await blob.text());
          const msg = Array.isArray(body?.message) ? body.message.join(", ") : body?.message;
          if (msg) throw Object.assign(new Error(msg), { response: { data: { message: msg }, status: err.response.status } });
        } catch (inner: any) {
          if (inner?.response) throw inner;
        }
      }
      throw err;
    }
    const cd = String(res.headers["content-disposition"] ?? "");
    const name = /filename="?([^";]+)"?/.exec(cd)?.[1] ?? fallbackName;
    const url = URL.createObjectURL(res.data as Blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  },
};
