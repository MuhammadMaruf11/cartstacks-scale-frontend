// 12CC - invoice export model shared by All Orders and Invoice Management. PURE (no React, no network, no path aliases) so it is
// unit-tested with plain Node. The server decides everything that matters (permissions, what can be exported, duplicates);
// this file only holds the selection rules, shapes the request and words the answers.

export const EXPORT_MAX_INVOICES = 500; // same cap as the backend
export const PREVIEW_MAX_INVOICES = 10;

export const EXPORT_SOURCES = ["ORDERS", "INVOICES"] as const;
export type ExportSource = (typeof EXPORT_SOURCES)[number];

export const EXPORT_FORMATS = ["COMBINED_PDF", "SEPARATE_ZIP", "PRINT"] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export const FORMAT_LABEL: Record<ExportFormat, string> = {
  COMBINED_PDF: "One combined PDF",
  SEPARATE_ZIP: "ZIP of separate PDFs (one per invoice)",
  PRINT: "Print",
};
export const FORMAT_HELP: Record<ExportFormat, string> = {
  COMBINED_PDF: "All invoices in a single PDF file, one after the other.",
  SEPARATE_ZIP: "One PDF per invoice, named by invoice number, packed in a ZIP.",
  PRINT: "Opens the combined PDF in the print dialog. A print is recorded in each order's print history.",
};

// ------------------------------------------------------------------------------------------------ selection
/**
 * What is selected. Either explicit ids (`allMatching` false) or "everything matching the filters" (`allMatching` true, `ids`
 * empty). `filterKey` identifies the filters the selection was made under: change the filters and an id selection is dropped,
 * so nothing that is no longer visible can be exported by accident.
 */
export interface ExportSelection {
  ids: string[];
  allMatching: boolean;
  filterKey: string | null;
}

export const emptySelection = (): ExportSelection => ({ ids: [], allMatching: false, filterKey: null });

function stable(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(stable);
  if (v && typeof v === "object") {
    return Object.fromEntries(
      Object.entries(v as Record<string, unknown>)
        .filter(([, x]) => x !== undefined && x !== null && x !== "")
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([k, x]) => [k, stable(x)]),
    );
  }
  return v;
}

/** Identity of a filter set: key order and empty values do not matter. Paging / sorting are NOT part of the filter. */
export function filterKeyOf(filter: Record<string, unknown> | null | undefined): string {
  return JSON.stringify(stable(filter ?? {}));
}

/** Replaces the explicit selection with `keys` (the table's complete key list); refuses (keeps the old one) past the cap. */
export function setSelectedIds(sel: ExportSelection, keys: ReadonlyArray<string | number>, filterKey: string, max = EXPORT_MAX_INVOICES): { selection: ExportSelection; refused: boolean } {
  const ids = Array.from(new Set(keys.map(String)));
  if (ids.length > max) return { selection: sel, refused: true };
  return { selection: { ids, allMatching: false, filterKey }, refused: false };
}

/** "Select all N matching": allowed only when N fits one export. */
export function selectAllMatching(sel: ExportSelection, filterKey: string, total: number | undefined, max = EXPORT_MAX_INVOICES): { selection: ExportSelection; refused: boolean } {
  if (typeof total !== "number" || total <= 0 || total > max) return { selection: sel, refused: true };
  return { selection: { ids: [], allMatching: true, filterKey }, refused: false };
}

/** Un-ticking a row while "all matching" is on turns it into an explicit selection of the rows on this page minus that row. */
export function leaveAllMatching(sel: ExportSelection, pageIds: string[], keys: ReadonlyArray<string | number>, filterKey: string): ExportSelection {
  if (!sel.allMatching) return { ids: Array.from(new Set(keys.map(String))), allMatching: false, filterKey };
  const keep = new Set(keys.map(String));
  return { ids: pageIds.filter((id) => keep.has(id)), allMatching: false, filterKey };
}

/** Filters changed: an explicit or all-matching selection made under other filters is dropped (never exported silently). */
export function reconcileOnFilterChange(sel: ExportSelection, filterKey: string): ExportSelection {
  if (sel.filterKey === null) return sel;
  return sel.filterKey === filterKey ? sel : emptySelection();
}

export const selectedCount = (sel: ExportSelection, totalMatching: number | undefined): number =>
  sel.allMatching ? (typeof totalMatching === "number" ? totalMatching : 0) : sel.ids.length;

export interface SelectionSummary {
  selected: number;
  matching: number | null;
  text: string;
  /** offer "Select all N matching" */
  canSelectAllMatching: boolean;
  /** the matching set is bigger than one export can hold */
  matchingTooMany: boolean;
}

/** The sentence the bars show: always BOTH numbers, never implying that the filtered rest is selected. */
export function selectionSummary(sel: ExportSelection, totalMatching: number | undefined, noun: string, max = EXPORT_MAX_INVOICES): SelectionSummary {
  const selected = selectedCount(sel, totalMatching);
  const matching = typeof totalMatching === "number" ? totalMatching : null;
  const plural = (n: number) => `${n} ${noun}${n === 1 ? "" : "s"}`;
  const parts = [`${plural(selected)} selected`];
  if (matching !== null) parts.push(`${plural(matching)} match the current filters`);
  const canSelectAllMatching = !sel.allMatching && matching !== null && matching > sel.ids.length && matching > 0 && matching <= max;
  const matchingTooMany = matching !== null && matching > max;
  if (sel.allMatching) parts.push("all of them are selected");
  else if (matching !== null && selected < matching) parts.push(`the other ${matching - selected} are NOT selected`);
  return { selected, matching, text: parts.join(" · "), canSelectAllMatching, matchingTooMany };
}

// ------------------------------------------------------------------------------------------------ request
export interface ExportRequestInput {
  source: ExportSource;
  selection: ExportSelection;
  /** the filters currently applied (used when the selection is "all matching") */
  filter: Record<string, unknown>;
  /** the matching count the user saw, sent with an all-matching export so a changed count is caught */
  matchingTotal?: number;
  format: ExportFormat;
  templateId?: string;
  paper?: string;
  customWidthMm?: number;
  customHeightMm?: number;
  requestId?: string;
  acknowledgeSkipped?: boolean;
}

const clean = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ""));

export function buildExportRequest(i: ExportRequestInput): Record<string, unknown> {
  const body: Record<string, unknown> = { source: i.source, format: i.format };
  if (i.selection.allMatching) {
    body.filter = clean(i.filter);
    if (typeof i.matchingTotal === "number") body.expectedTotal = i.matchingTotal;
  } else {
    body.ids = Array.from(new Set(i.selection.ids));
  }
  if (i.templateId) body.templateId = i.templateId;
  if (i.paper) body.paper = i.paper;
  if (i.customWidthMm) body.customWidthMm = i.customWidthMm;
  if (i.customHeightMm) body.customHeightMm = i.customHeightMm;
  if (i.requestId) body.requestId = i.requestId;
  if (i.acknowledgeSkipped) body.acknowledgeSkipped = true;
  return body;
}

/** A preview is of the first few invoices of the selection (the server refuses more than PREVIEW_MAX_INVOICES). */
export function previewIds(sel: ExportSelection, pageIds: string[]): string[] | null {
  const pool = sel.allMatching ? pageIds : sel.ids;
  return pool.length ? pool.slice(0, PREVIEW_MAX_INVOICES) : null;
}

export function newRequestId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// ------------------------------------------------------------------------------------------------ permissions (display only)
/** Which formats the buttons offer. The server derives and enforces the real set from the request; a hidden button is not security. */
export function allowedFormats(source: ExportSource, has: (key: string) => boolean): ExportFormat[] {
  if (!has("invoices.export")) return [];
  if (source === "ORDERS" ? !has("orders.view") : !has("invoices.view")) return [];
  const out: ExportFormat[] = ["COMBINED_PDF", "SEPARATE_ZIP"];
  if (has("invoices.print") && (source === "INVOICES" || has("orders.print"))) out.push("PRINT");
  return out;
}

export const canExportInvoices = (source: ExportSource, has: (key: string) => boolean): boolean => allowedFormats(source, has).length > 0;

// ------------------------------------------------------------------------------------------------ answers
export interface ExportProblem {
  id: string;
  orderNumber: string | null;
  invoiceNumber: string | null;
  code: string;
  reason: string;
}

export interface ExportCheckResult {
  source: ExportSource;
  mode: "ids" | "filter";
  requested: number;
  matching: number;
  duplicatesIgnored: number;
  exportable: number;
  willIssue: number;
  skipped: number;
  problems: ExportProblem[];
  selectionChanged: boolean;
  limits: { maxInvoices: number; maxPreview: number };
}

export const PROBLEM_LABEL: Record<string, string> = {
  NOT_FOUND: "Not found",
  ORDER_DELETED: "Order deleted",
  ORDER_OFFLOADED: "Order offloaded",
  NOT_INVOICEABLE: "Not invoiceable yet",
  NO_PERMISSION_TO_ISSUE: "No permission to issue",
  NOT_ISSUED_PREVIEW: "No invoice yet",
  ISSUE_FAILED: "Could not issue",
  RECORD_MISSING: "Invoice not loaded",
  RENDER_FAILED: "PDF failed",
};

export function problemLabel(code: string): string {
  return PROBLEM_LABEL[code] ?? code;
}

/** Counts per reason, biggest first - "12 not invoiceable yet · 2 order deleted". */
export function groupProblems(problems: ExportProblem[]): Array<{ code: string; label: string; count: number }> {
  const m = new Map<string, number>();
  for (const p of problems) m.set(p.code, (m.get(p.code) ?? 0) + 1);
  return [...m.entries()].map(([code, count]) => ({ code, label: problemLabel(code), count })).sort((a, b) => b.count - a.count || (a.code < b.code ? -1 : 1));
}

export function checkHeadline(c: Pick<ExportCheckResult, "requested" | "exportable" | "willIssue" | "skipped" | "matching" | "mode">, noun: string): string {
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const head = c.mode === "filter" ? `${plural(c.matching, noun)} match the current filters.` : `${plural(c.requested, noun)} selected.`;
  const body = c.skipped ? ` ${plural(c.exportable, "invoice")} can be exported; ${c.skipped} cannot (listed below).` : ` All ${plural(c.exportable, "invoice")} can be exported.`;
  const issue = c.willIssue ? ` ${plural(c.willIssue, "invoice")} will be issued now (the ${c.willIssue === 1 ? "order has" : "orders have"} none yet).` : "";
  return head + body + issue;
}

export type ExportErrorKind = "PROBLEMS" | "SELECTION_CHANGED" | "IN_PROGRESS" | "BUSY" | "FORBIDDEN" | "NOTHING" | "OTHER";

export interface ParsedExportError {
  kind: ExportErrorKind;
  message: string;
  problems: ExportProblem[];
  expected?: number;
  actual?: number;
}

/** Reads the server's flat error body ({ code, message, problems?, expected?, actual? }) into something the dialog can act on. */
export function parseExportError(status: number | undefined, body: unknown): ParsedExportError {
  const b = (body && typeof body === "object" ? (body as Record<string, unknown>) : {}) as Record<string, any>;
  const inner = b.message && typeof b.message === "object" ? (b.message as Record<string, any>) : {};
  const get = (k: string) => b[k] ?? inner[k];
  const code = String(get("code") ?? "");
  const rawMsg = typeof b.message === "string" ? b.message : typeof inner.message === "string" ? inner.message : "";
  const problems: ExportProblem[] = Array.isArray(get("problems")) ? (get("problems") as ExportProblem[]) : [];
  const message = rawMsg || (status === 403 ? "You don't have permission to export these invoices." : "Could not export the invoices.");
  if (code === "PROBLEMS_UNACKNOWLEDGED") return { kind: "PROBLEMS", message, problems };
  if (code === "SELECTION_CHANGED") return { kind: "SELECTION_CHANGED", message, problems, expected: Number(get("expected")), actual: Number(get("actual")) };
  if (code === "EXPORT_IN_PROGRESS") return { kind: "IN_PROGRESS", message, problems };
  if (code === "EXPORT_BUSY" || status === 429) return { kind: "BUSY", message, problems };
  if (code === "NOTHING_EXPORTED" || code === "NO_MATCH" || code === "NOTHING_SELECTED") return { kind: "NOTHING", message, problems };
  if (status === 403 || code === "PERMISSION_DENIED" || message.startsWith("PERMISSION_DENIED")) {
    return { kind: "FORBIDDEN", message: "You don't have permission to export these invoices.", problems };
  }
  return { kind: "OTHER", message, problems };
}

export interface ExportOutcome {
  requested: number;
  included: number;
  issued: number;
  skipped: number;
  replay: boolean;
}

/** From the X-Export-* response headers. Missing / garbled numbers fall back to the request, never to a made-up success. */
export function outcomeFromHeaders(h: Record<string, unknown> | undefined, fallbackRequested: number): ExportOutcome {
  const num = (k: string, d: number) => {
    const n = Number(h?.[k]);
    return Number.isFinite(n) && n >= 0 ? n : d;
  };
  return { requested: num("x-export-requested", fallbackRequested), included: num("x-export-included", 0), issued: num("x-export-issued", 0), skipped: num("x-export-skipped", 0), replay: String(h?.["x-export-replay"] ?? "0") === "1" };
}

export function outcomeText(o: ExportOutcome, format: ExportFormat): string {
  const noun = (n: number) => `${n} invoice${n === 1 ? "" : "s"}`;
  const verb = format === "PRINT" ? "Sent to print" : "Exported";
  let t = `${verb} ${noun(o.included)}`;
  if (o.requested !== o.included) t += ` of ${o.requested}`;
  if (o.issued) t += ` (${o.issued} issued now)`;
  t += ".";
  if (o.skipped) t += ` ${o.skipped} skipped - see the report.`;
  return t;
}

export function fileNameFromDisposition(disposition: unknown, fallback: string): string {
  const m = /filename="?([^";]+)"?/i.exec(typeof disposition === "string" ? disposition : "");
  const name = m?.[1]?.trim();
  return name && !/[\\/]/.test(name) ? name : fallback;
}

export const defaultFileName = (format: ExportFormat) => (format === "SEPARATE_ZIP" ? "invoices.zip" : "invoices.pdf");
