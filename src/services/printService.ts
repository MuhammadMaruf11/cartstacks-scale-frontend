/* eslint-disable @typescript-eslint/no-explicit-any */
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { selectionBody } from "@/lib/printDocuments";
import type { PrintCheckResult, PrintDocumentType, PrintSelection } from "@/lib/printDocuments";

// A blob response hides the JSON error body; turn it back into the JSON the error helpers (apiErrorMessage) understand.
async function unwrapBlobError(err: any): Promise<never> {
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

export const printService = {
  /** Which of these orders can be printed as this document and why the others cannot. Writes nothing. */
  check: async (documentType: PrintDocumentType, orderIds: string[]): Promise<PrintCheckResult> => {
    const { data } = await clientApi.post(endpoints.print.check, { documentType, orderIds });
    return (data?.data ?? data) as PrintCheckResult;
  },

  /**
   * Fetches the PDF (credentialed cookie-authenticated POST; no token in any URL) and opens it in a new tab, where the
   * browser's PDF viewer offers Print / Download. Returns the object URL so the caller can fall back to a download link
   * if a popup blocker stopped the new tab.
   */
  printDocuments: async (documentType: PrintDocumentType, orderIds: string[], selection?: PrintSelection): Promise<{ url: string; fileName: string; opened: boolean }> => {
    let res;
    try {
      res = await clientApi.post(endpoints.print.documents, { documentType, orderIds, ...(selection ? selectionBody(selection) : {}) }, { responseType: "blob" });
    } catch (err) {
      return unwrapBlobError(err);
    }
    const disposition: string = (res.headers?.["content-disposition"] as string) ?? "";
    const fileName = /filename="?([^";]+)"?/i.exec(disposition)?.[1] ?? "document.pdf";
    const url = URL.createObjectURL(new Blob([res.data as BlobPart], { type: "application/pdf" }));
    const w = window.open(url, "_blank");
    // the blob URL must outlive the new tab's load; it is released after a minute (or on page unload)
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return { url, fileName, opened: !!w };
  },

  /**
   * 12CB: the same document, for looking at BEFORE printing. The server writes nothing for a preview (no print log, no invoice
   * issued) and renders at most 10 orders. Returns a blob URL for an iframe; the caller revokes it.
   */
  preview: async (
    documentType: PrintDocumentType,
    orderIds: string[],
    selection: PrintSelection,
  ): Promise<{ url: string; previewedCount: number; selectedCount: number; skippedCount: number }> => {
    let res;
    try {
      res = await clientApi.post(endpoints.print.preview, { documentType, orderIds, ...selectionBody(selection) }, { responseType: "blob" });
    } catch (err) {
      return unwrapBlobError(err);
    }
    const h = res.headers ?? {};
    const num = (k: string, d: number) => {
      const n = Number(h[k]);
      return Number.isFinite(n) ? n : d;
    };
    const url = URL.createObjectURL(new Blob([res.data as BlobPart], { type: "application/pdf" }));
    return { url, previewedCount: num("x-preview-count", orderIds.length), selectedCount: num("x-preview-selected", orderIds.length), skippedCount: num("x-preview-skipped", 0) };
  },

  history: async (orderId: string): Promise<Array<{ id: string; documentType: PrintDocumentType; printedAt: string; printedBy: { id: string; name: string | null } | null }>> => {
    const { data } = await clientApi.get(endpoints.print.history(orderId));
    return (data?.data ?? data) as any[];
  },
};

/** Saves an already fetched PDF object URL as a file (used when the browser blocked the new tab). */
export function savePdfUrl(url: string, fileName: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
