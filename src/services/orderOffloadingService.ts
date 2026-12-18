/* eslint-disable @typescript-eslint/no-explicit-any */
import { clientApi } from "@/lib/axios";
import { endpoints } from "@/lib/endpoints";
import { saveBlob, blobErrorBody } from "@/lib/saveBlob";
import { apiErrorMessage } from "@/lib/apiError";

const unwrap = (res: any) => res?.data?.data ?? res?.data;
const e = endpoints.orderOffloading;

export interface OffloadSettings { enabled: boolean; minAgeDays: number; batchSize: number }

export const orderOffloadingService = {
  overview: async () => unwrap(await clientApi.get(e.overview)),
  settings: async () => unwrap(await clientApi.get(e.settings)) as OffloadSettings,
  saveSettings: async (v: OffloadSettings) => unwrap(await clientApi.put(e.settings, v)) as OffloadSettings,
  orders: async (params: Record<string, unknown>) => unwrap(await clientApi.get(e.orders, { params })),
  autoPreview: async () => unwrap(await clientApi.get(e.autoPreview)),
  autoRun: async () => unwrap(await clientApi.post(e.autoRun)),
  packages: async (params: Record<string, unknown>) => unwrap(await clientApi.get(e.packages, { params })),
  runs: async () => unwrap(await clientApi.get(e.runs)),
  detail: async (id: string) => unwrap(await clientApi.get(e.detail(id))),
  create: async (orderIds: string[], offload: boolean) => unwrap(await clientApi.post(e.packages, { orderIds, offload })),
  verify: async (id: string) => unwrap(await clientApi.post(e.verify(id))),
  offloadRemaining: async (id: string) => unwrap(await clientApi.post(e.offload(id))),
  restore: async (id: string, orderIds?: string[]) => unwrap(await clientApi.post(e.restore(id), orderIds?.length ? { orderIds } : {})),

  /** Downloads the package ZIP or one of its CSV views to the PC. Errors arrive as a Blob; decode them for a real message. */
  download: async (id: string, fileName: string) => {
    return downloadFile(e.download(id), { format: "zip" }, `${fileName}.zip`);
  },
  downloadCsv: async (id: string, code: string, file: "orders" | "items" | "payments") => {
    return downloadFile(e.download(id), { format: "csv", file }, `${code}-${file}.csv`);
  },
};

async function downloadFile(url: string, params: Record<string, string>, name: string): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const res = await clientApi.get(url, { params, responseType: "blob" });
    saveBlob(res.data as Blob, name);
    return { ok: true };
  } catch (err) {
    const body = await blobErrorBody(err);
    return { ok: false, message: apiErrorMessage(body !== undefined ? { response: { data: body } } : err, "Could not download the package") };
  }
}
