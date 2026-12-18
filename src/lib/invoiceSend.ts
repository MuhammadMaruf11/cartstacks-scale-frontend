// 12CE - bulk invoice sending + result reports, shared by All Orders and Invoice Management. PURE (no React, no network, no path
// aliases) so it is unit-tested with plain Node. The server decides everything that matters (permissions, delivery configuration,
// recipient validation, duplicate protection); this file shapes the request, words the answers and builds the downloadable reports.
// Type-only import (erased at runtime, so this file still runs under plain Node; no ".ts" extension, which `next build` would refuse).
import type { ExportProblem, ExportSelection, ExportSource } from "./invoiceExport";

export const SEND_MAX_RECORDS = 500; // same cap as the backend (and as one export)

export type SendIntent = "SEND" | "RETRY";
export type SendOutcome = "SENT" | "FAILED" | "UNKNOWN" | "ALREADY_SENT" | "IN_PROGRESS" | "SKIPPED" | "NOT_ATTEMPTED";

export interface SendResultRow {
  id: string;
  orderId: string | null;
  orderNumber: string | null;
  invoiceId: string | null;
  invoiceNumber: string | null;
  outcome: SendOutcome;
  code: string | null;
  reason: string | null;
  recipient: string | null;
  deliveryId: string | null;
  attempts: number;
  retryable: boolean;
  issuedNow: boolean;
  sentAt: string | null;
}

export interface SendSummary {
  source: ExportSource;
  mode: "ids" | "filter";
  intent: SendIntent;
  batchId: string;
  requested: number;
  sent: number;
  alreadySent: number;
  failed: number;
  unknown: number;
  inProgress: number;
  skipped: number;
  notAttempted: number;
  issuedNow: number;
  duplicatesIgnored: number;
  partial: boolean;
}

export interface SendRunResult {
  summary: SendSummary;
  results: SendResultRow[];
}

export interface SendCheckResult {
  source: ExportSource;
  mode: "ids" | "filter";
  requested: number;
  matching: number;
  duplicatesIgnored: number;
  sendable: number;
  willIssue: number;
  alreadySent: number;
  failedBefore: number;
  unknownBefore: number;
  inProgress: number;
  problems: Array<{ id: string; orderNumber: string | null; invoiceNumber: string | null; code: string; reason: string }>;
  selectionChanged: boolean;
  channel: { configured: boolean; problems: string[] };
  limits: { maxRecords: number };
}

export interface DeliveryBadge {
  deliveryId: string;
  status: "SENDING" | "SENT" | "FAILED" | "UNKNOWN";
  recipient: string | null;
  attempts: number;
  errorCode: string | null;
  errorMessage: string | null;
  sentAt: string | null;
  updatedAt: string;
}

// ------------------------------------------------------------------------------------------------ permissions (display only)
/** Offered when the user may send AND see the source list. The server derives and enforces the real set from every request. */
export function canSendInvoices(source: ExportSource, has: (key: string) => boolean): boolean {
  if (!has("invoices.send")) return false;
  return source === "ORDERS" ? has("orders.view") : has("invoices.view");
}

// ------------------------------------------------------------------------------------------------ request
export interface SendRequestInput {
  source: ExportSource;
  selection: ExportSelection;
  filter: Record<string, unknown>;
  matchingTotal?: number;
  intent?: SendIntent;
  resend?: boolean;
  confirmUnknown?: boolean;
  requestId?: string;
  batchId?: string;
}

const clean = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ""));

/** The selection part is the SAME shape the export sends (ids, or filter + expectedTotal); the send has no format / template / paper. */
export function buildSendRequest(i: SendRequestInput): Record<string, unknown> {
  const body: Record<string, unknown> = { source: i.source };
  if (i.selection.allMatching) {
    body.filter = clean(i.filter);
    if (typeof i.matchingTotal === "number") body.expectedTotal = i.matchingTotal;
  } else {
    body.ids = Array.from(new Set(i.selection.ids));
  }
  if (i.intent && i.intent !== "SEND") body.intent = i.intent;
  if (i.resend) body.resend = true;
  if (i.confirmUnknown) body.confirmUnknown = true;
  if (i.requestId) body.requestId = i.requestId;
  if (i.batchId) body.batchId = i.batchId;
  return body;
}

/** Ids of the records of a run that can be tried again: failed (retryable) ones for a RETRY, the ones the time limit did not reach for a continuation. */
export function retryIds(results: SendResultRow[]): string[] {
  return results.filter((r) => r.outcome === "FAILED" && r.retryable).map((r) => r.id);
}
export function continuationIds(results: SendResultRow[]): string[] {
  return results.filter((r) => r.outcome === "NOT_ATTEMPTED").map((r) => r.id);
}
/** UNKNOWN records need an explicit confirmation before they are sent again. */
export function unknownIds(results: SendResultRow[]): string[] {
  return results.filter((r) => r.outcome === "UNKNOWN").map((r) => r.id);
}
export function alreadySentIds(results: SendResultRow[]): string[] {
  return results.filter((r) => r.outcome === "ALREADY_SENT").map((r) => r.id);
}

/** Merges a follow-up run (retry / continuation / resend) into the table: a re-run row replaces the earlier row of the same id, order is kept. */
export function mergeResults(previous: SendResultRow[], next: SendResultRow[]): SendResultRow[] {
  const byId = new Map(next.map((r) => [r.id, r]));
  return previous.map((r) => byId.get(r.id) ?? r);
}

export function summarise(results: SendResultRow[]): Pick<SendSummary, "requested" | "sent" | "alreadySent" | "failed" | "unknown" | "inProgress" | "skipped" | "notAttempted"> {
  const n = (o: SendOutcome) => results.filter((r) => r.outcome === o).length;
  return { requested: results.length, sent: n("SENT"), alreadySent: n("ALREADY_SENT"), failed: n("FAILED"), unknown: n("UNKNOWN"), inProgress: n("IN_PROGRESS"), skipped: n("SKIPPED"), notAttempted: n("NOT_ATTEMPTED") };
}

// ------------------------------------------------------------------------------------------------ words
export const OUTCOME_LABEL: Record<SendOutcome, string> = {
  SENT: "Sent",
  FAILED: "Failed",
  UNKNOWN: "Not confirmed",
  ALREADY_SENT: "Already sent",
  IN_PROGRESS: "In progress",
  SKIPPED: "Skipped",
  NOT_ATTEMPTED: "Not attempted",
};
export const OUTCOME_COLOR: Record<SendOutcome, string> = {
  SENT: "green",
  FAILED: "red",
  UNKNOWN: "volcano",
  ALREADY_SENT: "blue",
  IN_PROGRESS: "gold",
  SKIPPED: "orange",
  NOT_ATTEMPTED: "default",
};

/** "3 sent, 1 already sent, 2 failed, 1 skipped". Zero parts are left out; "sent" is only ever what the mail server accepted. */
export function sendHeadline(s: Pick<SendSummary, "sent" | "alreadySent" | "failed" | "unknown" | "inProgress" | "skipped" | "notAttempted">): string {
  const parts: string[] = [];
  if (s.sent) parts.push(`${s.sent} sent`);
  if (s.alreadySent) parts.push(`${s.alreadySent} already sent`);
  if (s.failed) parts.push(`${s.failed} failed`);
  if (s.unknown) parts.push(`${s.unknown} not confirmed by the mail server`);
  if (s.inProgress) parts.push(`${s.inProgress} in progress`);
  if (s.skipped) parts.push(`${s.skipped} skipped`);
  if (s.notAttempted) parts.push(`${s.notAttempted} not attempted yet`);
  return parts.length ? parts.join(", ") : "Nothing was sent";
}

export type AlertType = "success" | "warning" | "error";
export function sendAlertType(s: Pick<SendSummary, "sent" | "failed" | "unknown" | "skipped" | "notAttempted" | "alreadySent" | "inProgress">): AlertType {
  if (s.sent === 0 && (s.failed || s.unknown)) return "error";
  if (s.failed || s.unknown || s.skipped || s.notAttempted || s.inProgress) return "warning";
  return s.sent || s.alreadySent ? "success" : "warning";
}

export function checkHeadline(c: Pick<SendCheckResult, "sendable" | "requested" | "willIssue" | "alreadySent" | "failedBefore" | "unknownBefore">, noun: string): string {
  const plural = (n: number) => `${n} ${noun}${n === 1 ? "" : "s"}`;
  const bits = [`${c.sendable} of ${plural(c.requested)} can be emailed`];
  if (c.willIssue) bits.push(`${c.willIssue} invoice${c.willIssue === 1 ? "" : "s"} will be generated first`);
  if (c.alreadySent) bits.push(`${c.alreadySent} already sent`);
  if (c.failedBefore) bits.push(`${c.failedBefore} failed earlier`);
  if (c.unknownBefore) bits.push(`${c.unknownBefore} not confirmed earlier`);
  return bits.join(" · ");
}

export function problemLabel(code: string): string {
  const m: Record<string, string> = {
    NO_EMAIL: "No email address",
    INVALID_EMAIL: "Invalid email address",
    NOT_FOUND: "Not found",
    ORDER_DELETED: "Order deleted",
    ORDER_OFFLOADED: "Order offloaded",
    NOT_INVOICEABLE: "Not invoiceable yet",
    NO_PERMISSION_TO_ISSUE: "No permission to generate",
    ISSUE_FAILED: "Invoice not generated",
    RECORD_MISSING: "Invoice missing",
    NOT_FAILED: "Nothing to retry",
    RENDER_FAILED: "PDF failed",
    TIME_BUDGET: "Time limit",
    ALREADY_SENT: "Already sent",
    IN_PROGRESS: "In progress",
    UNKNOWN_OUTCOME: "Not confirmed",
    REJECTED: "Address refused",
  };
  return m[code] ?? code.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());
}

// ------------------------------------------------------------------------------------------------ errors
export type SendErrorKind = "NOT_CONFIGURED" | "UNAVAILABLE" | "SELECTION_CHANGED" | "IN_PROGRESS" | "BUSY" | "FORBIDDEN" | "NOTHING" | "OTHER";
export interface ParsedSendError {
  kind: SendErrorKind;
  message: string;
  problems: string[];
  expected?: number;
  actual?: number;
}

/** Reads a failed /invoice-send answer (Nest nests the structured body inside `message` for an HttpException built from an object). */
export function parseSendError(status: number | undefined, body: unknown): ParsedSendError {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, any>;
  const inner = b.message && typeof b.message === "object" ? (b.message as Record<string, any>) : {};
  const get = (k: string) => b[k] ?? inner[k];
  const code = String(get("code") ?? "");
  const rawMsg = typeof b.message === "string" ? b.message : typeof inner.message === "string" ? inner.message : "";
  const problems: string[] = Array.isArray(get("problems")) ? (get("problems") as unknown[]).map(String) : [];
  const message = rawMsg || (status === 403 ? "You don't have permission to send invoices." : "Could not send the invoices.");
  if (code === "DELIVERY_NOT_CONFIGURED") return { kind: "NOT_CONFIGURED", message, problems };
  if (code === "DELIVERY_UNAVAILABLE" || status === 503) return { kind: "UNAVAILABLE", message, problems };
  if (code === "SELECTION_CHANGED") return { kind: "SELECTION_CHANGED", message, problems, expected: Number(get("expected")), actual: Number(get("actual")) };
  if (code === "EXPORT_IN_PROGRESS") return { kind: "IN_PROGRESS", message, problems };
  if (code === "EXPORT_BUSY" || status === 429) return { kind: "BUSY", message, problems };
  if (code === "NO_MATCH" || code === "NOTHING_SELECTED") return { kind: "NOTHING", message, problems };
  if (status === 403 || code === "PERMISSION_DENIED" || message.startsWith("PERMISSION_DENIED")) return { kind: "FORBIDDEN", message: "You don't have permission to send these invoices.", problems };
  return { kind: "OTHER", message, problems };
}

// ------------------------------------------------------------------------------------------------ reports (CSV)
const FORMULA = /^[=+\-@\t\r]/;
/** RFC 4180 cell; a leading = + - @ is neutralised so a spreadsheet never runs a customer-controlled value as a formula. */
export function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? "" : String(v);
  if (FORMULA.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
const csv = (rows: unknown[][]) => rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";

/** Result report of a send run (every record, including skipped ones, with the reason). Addresses are the masked ones the server sent. */
export function sendResultsCsv(results: SendResultRow[]): string {
  return csv([
    ["Reference", "Order number", "Invoice number", "Result", "Code", "Reason", "Recipient (masked)", "Attempts", "Invoice generated by this run", "Delivery ID", "Sent at"],
    ...results.map((r) => [r.orderNumber ?? r.invoiceNumber ?? r.id, r.orderNumber, r.invoiceNumber, OUTCOME_LABEL[r.outcome] ?? r.outcome, r.code, r.reason, r.recipient, r.attempts, r.issuedNow ? "yes" : "no", r.deliveryId, r.sentAt]),
  ]);
}

/** Result report of a bulk generate run. */
export function generateResultsCsv(results: Array<{ orderId: string; orderNumber: string | null; outcome: string; reason?: string; invoiceId?: string; invoiceNumber?: string }>): string {
  return csv([
    ["Order number", "Order ID", "Result", "Reason", "Invoice number"],
    ...results.map((r) => [r.orderNumber, r.orderId, r.outcome, r.reason, r.invoiceNumber]),
  ]);
}

/** Report of the records an invoice export could not include (the dialog shows them; this is the downloadable copy). */
export function exportProblemsCsv(problems: ExportProblem[]): string {
  return csv([["Order number", "Invoice number", "Code", "Reason", "ID"], ...problems.map((p) => [p.orderNumber, p.invoiceNumber, p.code, p.reason, p.id])]);
}

export function reportFileName(kind: "send" | "generate" | "export", now: Date = new Date()): string {
  const stamp = now.toISOString().slice(0, 16).replace(/[-:T]/g, "");
  return `invoice-${kind}-report-${stamp}.csv`;
}

// ------------------------------------------------------------------------------------------------ follow-up runs
/**
 * A retry / confirmation of rows that came from an All Orders selection is sent as source INVOICES (their invoice ids), so its
 * answer is keyed by invoice id. This puts the ORIGINAL row id back, so the follow-up replaces the right row of the table.
 */
export function remapIds(next: SendResultRow[], originalIdByInvoiceId: Map<string, string>): SendResultRow[] {
  return next.map((r) => ({ ...r, id: (r.invoiceId && originalIdByInvoiceId.get(r.invoiceId)) || r.id }));
}

export const invoiceIdsOf = (results: SendResultRow[], ids: string[]): string[] => {
  const want = new Set(ids);
  return results.filter((r) => want.has(r.id) && r.invoiceId).map((r) => r.invoiceId as string);
};
