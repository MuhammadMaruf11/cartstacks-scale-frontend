/* eslint-disable @typescript-eslint/no-explicit-any */
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { readBlobError, type SubscriberCsvBatch } from "@/lib/subscriberCsv";

const E = endpoints.newsletter.subscriberCsv;
const unwrap = <T,>(d: any): T => (d?.data ?? d) as T;

export interface SubscriberCsvGuide {
  limits: { maxFileSizeLabel: string; maxRows: number; maxExportRows: number; encoding: string; batchSize: number };
  consentStatuses: string[];
  columns: { name: string; kind: "import" | "reference"; required: "always" | "either" | "no"; type: string; description: string; accepted: string; example: string }[];
  rules: { matching: string[]; blankCells: string[]; consent: string[]; safety: string[] };
}

function filenameFrom(cd: unknown, fallback: string) {
  return /filename="?([^";]+)"?/.exec(String(cd ?? ""))?.[1] ?? fallback;
}
function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}

export const subscriberCsvService = {
  guide: async () => unwrap<SubscriberCsvGuide>((await clientApi.get(E.fieldGuide)).data),
  preview: async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return unwrap<SubscriberCsvBatch>((await clientApi.post(E.preview, form, { headers: { "Content-Type": "multipart/form-data" } })).data);
  },
  detail: async (id: string) => unwrap<SubscriberCsvBatch>((await clientApi.get(E.detail(id))).data),
  confirm: async (id: string) => unwrap<SubscriberCsvBatch>((await clientApi.post(E.confirm(id))).data),
  retry: async (id: string) => unwrap<SubscriberCsvBatch>((await clientApi.post(E.retry(id))).data),
  discard: async (id: string) => unwrap<SubscriberCsvBatch>((await clientApi.post(E.discard(id))).data),

  /** Authenticated CSV download (template, sample, error report). Throws Error(message). */
  download: async (path: string, fallbackName: string) => {
    try {
      const res = await clientApi.get(path, { responseType: "blob" });
      saveBlob(res.data as Blob, filenameFrom(res.headers["content-disposition"], fallbackName));
    } catch (err) {
      throw new Error(await readBlobError((err as any)?.response?.data, "The file could not be downloaded. Please try again."));
    }
  },
  exportContacts: async (body: Record<string, unknown>): Promise<{ rows: number }> => {
    try {
      const res = await clientApi.post(E.export, body, { responseType: "blob" });
      saveBlob(res.data as Blob, filenameFrom(res.headers["content-disposition"], "cartstacks-scale-newsletter-subscribers.csv"));
      return { rows: Number(res.headers["x-export-rows"] ?? 0) };
    } catch (err) {
      throw new Error(await readBlobError((err as any)?.response?.data, "The export could not be created. Please try again."));
    }
  },
};
