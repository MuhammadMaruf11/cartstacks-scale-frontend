/* eslint-disable @typescript-eslint/no-explicit-any */
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import type { HistBatch, HistDefaults, HistPreview, HistRow, HistRunResult } from "@/lib/historicalOrderImport";

// PHASE 08B: thin client for the Phase 08A routes (orders/historical-imports). Every route needs orders.import on the server.
// Nothing here touches stock, payments, e-mail, notifications or couriers: the server never does either for these routes.
const unwrap = <T,>(d: any): T => (d?.data ?? d) as T;
const E = endpoints.orders.historicalImports;

export const historicalOrderImportService = {
  defaults: async () => unwrap<HistDefaults>((await clientApi.get(E.defaults)).data),
  sample: async () => unwrap<Record<string, any[]>>((await clientApi.get(E.sample)).data),
  /** multipart: `file` + `options` (JSON string). Writes nothing to orders. No client timeout: a big file may take a while to validate. */
  preview: async (payload: { file: File; options: Record<string, unknown>; signal?: AbortSignal; onUploadProgress?: (pct: number) => void }) => {
    const form = new FormData();
    form.append("options", JSON.stringify(payload.options));
    form.append("file", payload.file);
    const res = await clientApi.post(E.preview, form, {
      headers: { "Content-Type": "multipart/form-data" },
      signal: payload.signal,
      timeout: 0,
      onUploadProgress: (e) => {
        if (payload.onUploadProgress && e.total) payload.onUploadProgress(Math.round((e.loaded / e.total) * 100));
      },
    });
    return unwrap<HistPreview>(res.data);
  },
  list: async (params: { page: number; limit: number }) =>
    unwrap<{ items: HistBatch[]; total: number; page: number; limit: number }>((await clientApi.get(E.list, { params })).data),
  detail: async (id: string) => unwrap<HistBatch>((await clientApi.get(E.detail(id))).data),
  rows: async (id: string, params: { status?: string; page: number; limit: number }) =>
    unwrap<{ items: HistRow[]; total: number; page: number; limit: number }>((await clientApi.get(E.rows(id), { params: { ...params, status: params.status || undefined } })).data),
  /** One call imports at most ~200 orders; `hasMore` says the UI must call again. */
  confirm: async (id: string) => unwrap<HistRunResult>((await clientApi.post(E.confirm(id), undefined, { timeout: 0 })).data),
  retry: async (id: string) => unwrap<HistRunResult>((await clientApi.post(E.retry(id), undefined, { timeout: 0 })).data),
  /** PHASE 08C: a plain preview needs no body; a batch that was already started is only discarded with confirm: true. */
  discard: async (id: string, confirm = false) => unwrap<HistBatch>((await clientApi.post(E.discard(id), confirm ? { confirm: true } : {})).data),
  /** PHASE 08C: continue an interrupted batch (waiting rows only). */
  resume: async (id: string) => unwrap<HistRunResult>((await clientApi.post(E.resume(id), undefined, { timeout: 0 })).data),
  /** PHASE 08C: retry one failed row. */
  retryRow: async (id: string, rowId: string) => unwrap<HistRunResult>((await clientApi.post(E.retryRow(id, rowId), undefined, { timeout: 0 })).data),
};
