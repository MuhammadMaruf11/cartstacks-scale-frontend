/* eslint-disable @typescript-eslint/no-explicit-any */
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { fileNameFromDisposition, outcomeFromHeaders, parsePdfError } from "@/lib/orderPdfExport";
import type { ParsedPdfError, PdfCheckResult, PdfOptions, PdfOutcome } from "@/lib/orderPdfExport";

/** Thrown for every failed export call; carries the parsed server answer (problem list, changed count, ...). */
export class OrderPdfExportError extends Error {
  readonly parsed: ParsedPdfError;
  constructor(parsed: ParsedPdfError) {
    super(parsed.message);
    this.name = "OrderPdfExportError";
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
  throw new OrderPdfExportError(parsePdfError(res?.status, body));
}

export const orderPdfExportService = {
  /** Layouts, columns, papers and limits. Internal columns are listed only when the signed-in user may export them. */
  options: async (): Promise<PdfOptions> => {
    try {
      const { data } = await clientApi.get(endpoints.orderPdfExport.options);
      return (data?.data ?? data) as PdfOptions;
    } catch (err) {
      return failure(err);
    }
  },

  /** Dry run: how many orders the selection holds, which cannot be exported and why. Writes nothing. */
  check: async (body: Record<string, unknown>): Promise<PdfCheckResult> => {
    try {
      const { data } = await clientApi.post(endpoints.orderPdfExport.check, body);
      return (data?.data ?? data) as PdfCheckResult;
    } catch (err) {
      return failure(err);
    }
  },

  /** The PDF. Credentialed cookie-authenticated POST; no token in any URL. */
  download: async (body: Record<string, unknown>, fallbackRequested: number): Promise<{ blob: Blob; fileName: string; outcome: PdfOutcome }> => {
    try {
      const res = await clientApi.post(endpoints.orderPdfExport.download, body, { responseType: "blob" });
      const h = (res.headers ?? {}) as Record<string, unknown>;
      return {
        blob: new Blob([res.data as BlobPart], { type: "application/pdf" }),
        fileName: fileNameFromDisposition(h["content-disposition"]),
        outcome: outcomeFromHeaders(h, fallbackRequested),
      };
    } catch (err) {
      return failure(err);
    }
  },

  /** The same renderer on the first few orders only. Returns a blob URL for an iframe; the caller revokes it. */
  preview: async (body: Record<string, unknown>): Promise<{ url: string; outcome: PdfOutcome }> => {
    try {
      const res = await clientApi.post(endpoints.orderPdfExport.preview, body, { responseType: "blob" });
      const url = URL.createObjectURL(new Blob([res.data as BlobPart], { type: "application/pdf" }));
      return { url, outcome: outcomeFromHeaders((res.headers ?? {}) as Record<string, unknown>, 0) };
    } catch (err) {
      return failure(err);
    }
  },
};
