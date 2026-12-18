/* eslint-disable @typescript-eslint/no-explicit-any */
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { saveBlob, blobErrorBody } from "@/lib/saveBlob";
import { apiErrorMessage } from "@/lib/apiError";
import type { VerificationLatest, VerificationRun } from "@/lib/archiveVerification";
import type { ArchiveOverview, ArchivePreview, ArchiveSelection, ArchiveSummary, PickerOrder } from "@/lib/csvArchive";

// PHASE 09A: thin client for /csv-archive. Export only: no call here can change an order. Every route needs orders.csv_archive.
const unwrap = <T,>(d: any): T => (d?.data ?? d) as T;
const E = endpoints.csvArchive;

export const csvArchiveService = {
  overview: async () => unwrap<ArchiveOverview>((await clientApi.get(E.overview)).data),
  orders: async (params: Record<string, unknown>) => unwrap<{ items: PickerOrder[]; total: number; page: number; limit: number }>((await clientApi.get(E.orders, { params })).data),
  preview: async (selection: ArchiveSelection) => unwrap<ArchivePreview>((await clientApi.post(E.preview, { selection })).data),
  /** Generating can take a while for a big range: no client timeout. `confirm` is the explicit confirmation of the dialog. */
  create: async (selection: ArchiveSelection, expectedOrders: number) =>
    unwrap<{ code: string; bytes: number; manifest: any }>((await clientApi.post(E.archives, { selection, confirm: true, expectedOrders }, { timeout: 0 })).data),
  list: async (params: { page: number; limit: number }) => unwrap<{ items: ArchiveSummary[]; total: number; page: number; limit: number }>((await clientApi.get(E.archives, { params })).data),
  detail: async (code: string) => unwrap<any>((await clientApi.get(E.detail(code))).data),
  // PHASE 09CC: verification (09CB API). Read-only against the archive; needs orders.csv_archive.
  startVerification: async (code: string) => unwrap<VerificationRun>((await clientApi.post(E.verify(code), {})).data),
  latestVerification: async (code: string) => unwrap<VerificationLatest>((await clientApi.get(E.verifyLatest(code))).data),
  verificationRun: async (runId: string) => unwrap<VerificationRun>((await clientApi.get(E.verifyRun(runId))).data),
  /** Saves the ZIP to the PC. Errors arrive as a Blob; decode them for a real message. */
  download: async (code: string): Promise<{ ok: true } | { ok: false; message: string }> => {
    try {
      const res = await clientApi.get(E.download(code), { responseType: "blob", timeout: 0 });
      saveBlob(res.data as Blob, `${code}.zip`);
      return { ok: true };
    } catch (err) {
      const body = await blobErrorBody(err);
      return { ok: false, message: apiErrorMessage(body !== undefined ? { response: { data: body } } : err, "Could not download the archive") };
    }
  },
};
