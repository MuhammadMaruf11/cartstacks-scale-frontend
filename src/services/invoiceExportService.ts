/* eslint-disable @typescript-eslint/no-explicit-any */
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { defaultFileName, fileNameFromDisposition, outcomeFromHeaders, parseExportError } from "@/lib/invoiceExport";
import type { ExportCheckResult, ExportFormat, ExportOutcome, ParsedExportError } from "@/lib/invoiceExport";

/** Thrown for every failed export call; carries the parsed server answer (problem list, changed count, ...). */
export class InvoiceExportError extends Error {
  readonly parsed: ParsedExportError;
  constructor(parsed: ParsedExportError) {
    super(parsed.message);
    this.name = "InvoiceExportError";
    this.parsed = parsed;
  }
}

// A blob response hides the JSON error body: read it back so the structured fields (problems, expected / actual) survive.
async function failure(err: any): Promise<never> {
  const res = err?.response;
  let body: unknown = res?.data;
  if (typeof Blob !== "undefined" && body instanceof Blob) {
    try {
      body = JSON.parse(await body.text());
    } catch {
      body = undefined;
    }
  }
  throw new InvoiceExportError(parseExportError(res?.status, body));
}

export interface InvoiceTemplateInfo {
  id: string;
  label: string;
  description: string;
  papers: string[];
  defaultPaper: string;
}

export const invoiceExportService = {
  templates: async (): Promise<InvoiceTemplateInfo[]> => {
    const { data } = await clientApi.get(endpoints.invoiceExport.templates);
    return (data?.data ?? data) as InvoiceTemplateInfo[];
  },

  /** Dry run: counts and the records that cannot be exported, with the reason. Writes nothing. */
  check: async (body: Record<string, unknown>): Promise<ExportCheckResult> => {
    try {
      const { data } = await clientApi.post(endpoints.invoiceExport.check, body);
      return (data?.data ?? data) as ExportCheckResult;
    } catch (err) {
      return failure(err);
    }
  },

  /** The file (PDF or ZIP). Credentialed cookie-authenticated POST; no token in any URL. */
  download: async (body: Record<string, unknown>, format: ExportFormat, fallbackRequested: number): Promise<{ blob: Blob; fileName: string; outcome: ExportOutcome }> => {
    try {
      const res = await clientApi.post(endpoints.invoiceExport.download, body, { responseType: "blob" });
      const h = (res.headers ?? {}) as Record<string, unknown>;
      return {
        blob: new Blob([res.data as BlobPart], { type: format === "SEPARATE_ZIP" ? "application/zip" : "application/pdf" }),
        fileName: fileNameFromDisposition(h["content-disposition"], defaultFileName(format)),
        outcome: outcomeFromHeaders(h, fallbackRequested),
      };
    } catch (err) {
      return failure(err);
    }
  },

  /** Same renderer, no side effects (no invoice issued, no print log). Returns a blob URL for an iframe; the caller revokes it. */
  preview: async (body: Record<string, unknown>): Promise<{ url: string; outcome: ExportOutcome }> => {
    try {
      const res = await clientApi.post(endpoints.invoiceExport.preview, body, { responseType: "blob" });
      const url = URL.createObjectURL(new Blob([res.data as BlobPart], { type: "application/pdf" }));
      return { url, outcome: outcomeFromHeaders((res.headers ?? {}) as Record<string, unknown>, 0) };
    } catch (err) {
      return failure(err);
    }
  },
};

/** Prints a PDF blob through a hidden iframe (falls back to opening it in a tab when the browser blocks that). */
export function printPdfBlob(blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  frame.src = url;
  const cleanup = () => {
    setTimeout(() => {
      frame.remove();
      URL.revokeObjectURL(url);
    }, 60_000);
  };
  frame.onload = () => {
    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    } catch {
      window.open(url, "_blank");
    }
    cleanup();
  };
  document.body.appendChild(frame);
}
