/* eslint-disable @typescript-eslint/no-explicit-any */
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { parseSendError, type DeliveryBadge, type ParsedSendError, type SendCheckResult, type SendRunResult } from "@/lib/invoiceSend";

/** Thrown for every failed send call; carries the parsed server answer. */
export class InvoiceSendError extends Error {
  readonly parsed: ParsedSendError;
  constructor(parsed: ParsedSendError) {
    super(parsed.message);
    this.name = "InvoiceSendError";
    this.parsed = parsed;
  }
}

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
  throw new InvoiceSendError(parseSendError(res?.status, body));
}

const unwrap = <T,>(data: any): T => (data?.data ?? data) as T;

export const invoiceSendService = {
  /** Dry run: counts, the records that cannot be sent (with the reason), what was already sent, and whether email delivery is configured. Sends nothing. */
  check: async (body: Record<string, unknown>): Promise<SendCheckResult> => {
    try {
      const { data } = await clientApi.post(endpoints.invoiceSend.check, body);
      return unwrap<SendCheckResult>(data);
    } catch (err) {
      return failure(err);
    }
  },

  /** The send (or a retry / continuation): per-record results. A result is SENT only when the mail server accepted the message. */
  send: async (body: Record<string, unknown>): Promise<SendRunResult> => {
    try {
      // a bulk send can take a while on the server (it stops by itself and reports the rest as "not attempted")
      const { data } = await clientApi.post(endpoints.invoiceSend.send, body, { timeout: 120_000 });
      return unwrap<SendRunResult>(data);
    } catch (err) {
      return failure(err);
    }
  },

  /** The newest delivery per invoice (list badges). */
  deliveries: async (invoiceIds: string[]): Promise<Record<string, DeliveryBadge>> => {
    if (!invoiceIds.length) return {};
    const { data } = await clientApi.get(endpoints.invoiceSend.deliveries, { params: { invoiceIds: invoiceIds.join(",") } });
    return unwrap<Record<string, DeliveryBadge>>(data) ?? {};
  },

  /** CSV of the recorded deliveries of one batch (survives a reload). */
  batchReport: async (batchId: string): Promise<Blob> => {
    try {
      const res = await clientApi.get(endpoints.invoiceSend.batchReport(batchId), { responseType: "blob" });
      return new Blob([res.data as BlobPart], { type: "text/csv;charset=utf-8" });
    } catch (err) {
      return failure(err);
    }
  },
};
