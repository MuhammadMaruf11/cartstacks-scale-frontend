// 12CD - All Orders PDF export model. PURE (no React, no network, no path aliases) so it is unit-tested with plain Node.
// The server decides everything that matters (permissions, internal fields, what can be exported, the layouts and columns themselves:
// they come from GET /orders-pdf-export/options, so this file holds no second copy of the column catalogue). This file only shapes the
// request, mirrors the width check to warn before the server refuses, and words the answers.

export const PDF_LAYOUT_IDS = ["COMPACT", "DETAILED", "ITEM_WISE", "CUSTOMER_DELIVERY"] as const;
export type PdfLayoutId = (typeof PDF_LAYOUT_IDS)[number];
export type PdfPaper = "A4" | "A3" | "LETTER" | "LEGAL";
export type PdfOrientation = "portrait" | "landscape";
export type PdfIntent = "DOWNLOAD" | "PRINT";

export const PAPER_LABEL: Record<PdfPaper, string> = { A4: "A4", A3: "A3", LETTER: "Letter", LEGAL: "Legal" };
export const ORIENTATION_LABEL: Record<PdfOrientation, string> = { portrait: "Portrait", landscape: "Landscape" };

export interface PdfColumnInfo {
  key: string;
  label: string;
  group: string;
  minWidth: number;
  internal?: boolean;
}
export interface PdfLayoutInfo {
  id: PdfLayoutId;
  label: string;
  description: string;
  defaultColumns: string[];
  lockedColumns: string[];
  defaultOrientation: PdfOrientation;
  maxOrders: number;
  columns: PdfColumnInfo[];
}
export interface PdfOptions {
  layouts: PdfLayoutInfo[];
  papers: PdfPaper[];
  orientations: PdfOrientation[];
  /** printable width in points, keyed "A4:portrait" */
  usable: Record<string, number>;
  maxSelectedIds: number;
  previewMaxOrders: number;
  canExportInternal: boolean;
}

// ------------------------------------------------------------------------------------------------ permissions (display only)
/** Whether the Export PDF controls are offered. The server enforces the real rule on every request; a hidden button is not security. */
export const canExportOrdersPdf = (has: (key: string) => boolean): boolean => has("orders.view") && has("orders.export");
export const canExportInternalFields = (has: (key: string) => boolean): boolean => canExportOrdersPdf(has) && has("orders.export_internal");

// ------------------------------------------------------------------------------------------------ selection + request
/** What is exported: the explicitly selected orders, or EVERY order matching the filters (never "the visible page"). */
export type PdfSelection = { kind: "ids"; ids: string[] } | { kind: "filter"; filter: Record<string, unknown>; matchingTotal?: number };

export interface PdfSort {
  sortBy?: "createdAt" | "total" | "orderNumber" | "status";
  sortOrder?: "asc" | "desc";
}

export interface PdfRequestInput {
  selection: PdfSelection;
  sort?: PdfSort;
  layout: PdfLayoutId;
  orientation?: PdfOrientation;
  paper?: PdfPaper;
  columns?: string[];
  title?: string;
  groupItems?: boolean;
  includeTotals?: boolean;
  intent?: PdfIntent;
  requestId?: string;
  acknowledgeSkipped?: boolean;
}

/** Filter keys the server accepts: exactly the filters of the All Orders list. Page / limit / sort can never travel as a filter. */
export const EXPORT_FILTER_KEYS = ["search", "status", "paymentStatus", "paymentMethod", "source", "sourcePlatform", "platform", "sku", "dateFrom", "dateTo"] as const;

export function cleanFilter(filter: Record<string, unknown> | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of EXPORT_FILTER_KEYS) {
    const v = filter?.[k];
    if (typeof v === "string" && v.trim()) out[k] = v.trim();
  }
  return out;
}

export function buildPdfRequest(i: PdfRequestInput): Record<string, unknown> {
  const body: Record<string, unknown> = { layout: i.layout };
  if (i.selection.kind === "ids") {
    body.ids = Array.from(new Set(i.selection.ids));
  } else {
    body.filter = cleanFilter(i.selection.filter);
    if (typeof i.selection.matchingTotal === "number") body.expectedTotal = i.selection.matchingTotal;
  }
  if (i.sort?.sortBy) body.sortBy = i.sort.sortBy;
  if (i.sort?.sortOrder) body.sortOrder = i.sort.sortOrder;
  if (i.orientation) body.orientation = i.orientation;
  if (i.paper) body.paper = i.paper;
  if (i.columns && i.columns.length) body.columns = Array.from(new Set(i.columns));
  if (i.title && i.title.trim()) body.title = i.title.trim().slice(0, 120);
  if (i.groupItems !== undefined) body.groupItems = i.groupItems;
  if (i.includeTotals !== undefined) body.includeTotals = i.includeTotals;
  if (i.intent) body.intent = i.intent;
  if (i.requestId) body.requestId = i.requestId;
  if (i.acknowledgeSkipped) body.acknowledgeSkipped = true;
  return body;
}

export function newRequestId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// ------------------------------------------------------------------------------------------------ columns
export const layoutInfo = (o: PdfOptions, id: PdfLayoutId): PdfLayoutInfo => o.layouts.find((l) => l.id === id) ?? o.layouts[0];

/** The layout's default columns, limited to the ones this caller may use (the server lists internal columns only for permitted callers). */
export function defaultColumnsFor(o: PdfOptions, id: PdfLayoutId): string[] {
  const l = layoutInfo(o, id);
  const allowed = new Set(l.columns.map((c) => c.key));
  return l.defaultColumns.filter((k) => allowed.has(k));
}

/** Toggles one column; locked columns cannot be removed; the result keeps the catalogue's order. */
export function toggleColumn(o: PdfOptions, id: PdfLayoutId, current: string[], key: string): string[] {
  const l = layoutInfo(o, id);
  if (l.lockedColumns.includes(key)) return current;
  const next = new Set(current);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  return l.columns.map((c) => c.key).filter((k) => next.has(k) || l.lockedColumns.includes(k));
}

/** Keeps only columns that exist for the layout (used when the user switches layout). */
export function columnsForSwitch(o: PdfOptions, id: PdfLayoutId): string[] {
  return defaultColumnsFor(o, id);
}

export function groupColumns(cols: PdfColumnInfo[]): Array<{ group: string; columns: PdfColumnInfo[] }> {
  const order: string[] = [];
  const map = new Map<string, PdfColumnInfo[]>();
  for (const c of cols) {
    if (!map.has(c.group)) {
      map.set(c.group, []);
      order.push(c.group);
    }
    map.get(c.group)!.push(c);
  }
  return order.map((group) => ({ group, columns: map.get(group)! }));
}

export interface FitReport {
  fits: boolean;
  needed: number;
  available: number;
}

/**
 * Mirrors the server's width rule (every column at least its minimum width): warns BEFORE the server refuses with TOO_WIDE. The
 * detailed report fits only its item columns in a table; everything else is laid out as facts / amounts.
 */
export function fitReport(o: PdfOptions, id: PdfLayoutId, keys: string[], paper: PdfPaper, orientation: PdfOrientation): FitReport {
  const l = layoutInfo(o, id);
  const byKey = new Map(l.columns.map((c) => [c.key, c]));
  const tableKeys = id === "DETAILED" ? keys.filter((k) => k.startsWith("item")) : keys;
  const needed = Math.ceil(tableKeys.reduce((s, k) => s + (byKey.get(k)?.minWidth ?? 0), 0));
  const available = o.usable[`${paper}:${orientation}`] ?? 0;
  return { fits: needed <= available, needed, available };
}

/** At least one item column is needed by the item-wise report. */
export function columnsProblem(o: PdfOptions, id: PdfLayoutId, keys: string[], paper: PdfPaper, orientation: PdfOrientation): string | null {
  if (keys.length === 0) return "Choose at least one column.";
  if (id === "ITEM_WISE" && !keys.some((k) => k.startsWith("item"))) return "The item-wise report needs at least one item column (product, SKU, variation, quantity, price or total).";
  const f = fitReport(o, id, keys, paper, orientation);
  if (!f.fits) return `These columns need ${f.needed} pt but the page has ${f.available} pt. Choose landscape, a larger paper or fewer columns.`;
  return null;
}

// ------------------------------------------------------------------------------------------------ answers
export interface PdfProblem {
  id: string;
  orderNumber: string | null;
  code: string;
  reason: string;
}
export interface PdfCheckResult {
  mode: "ids" | "filter";
  layout: PdfLayoutId;
  requested: number;
  matching: number;
  exportable: number;
  skipped: number;
  duplicatesIgnored: number;
  problems: PdfProblem[];
  selectionChanged: boolean;
  maxOrders: number;
}

export const PROBLEM_LABEL: Record<string, string> = { NOT_FOUND: "Not found", ORDER_DELETED: "Order deleted", ORDER_OFFLOADED: "Order offloaded" };
export const problemLabel = (code: string) => PROBLEM_LABEL[code] ?? code;

export function checkHeadline(c: Pick<PdfCheckResult, "mode" | "requested" | "matching" | "exportable" | "skipped" | "maxOrders">): string {
  const plural = (n: number) => `${n} order${n === 1 ? "" : "s"}`;
  if (c.mode === "filter") {
    if (c.matching > c.maxOrders) return `${plural(c.matching)} match the current filters; this layout holds at most ${c.maxOrders} per PDF. Narrow the filters (dates, status, platform) or pick the Compact Order List.`;
    return `${plural(c.matching)} match the current filters: every one of them will be in the PDF, not just the page you are looking at.`;
  }
  const head = `${plural(c.requested)} selected.`;
  return c.skipped ? `${head} ${plural(c.exportable)} can be exported; ${c.skipped} cannot (listed below).` : `${head} All can be exported.`;
}

export type PdfErrorKind = "PROBLEMS" | "SELECTION_CHANGED" | "IN_PROGRESS" | "BUSY" | "FORBIDDEN" | "COLUMNS" | "TOO_MANY" | "NOTHING" | "OTHER";
export interface ParsedPdfError {
  kind: PdfErrorKind;
  message: string;
  problems: PdfProblem[];
  expected?: number;
  actual?: number;
}

/** Reads the server's flat error body ({ code, message, problems?, expected?, actual? }) into something the dialog can act on. */
export function parsePdfError(status: number | undefined, body: unknown): ParsedPdfError {
  const b = (body && typeof body === "object" ? (body as Record<string, unknown>) : {}) as Record<string, any>;
  const inner = b.message && typeof b.message === "object" ? (b.message as Record<string, any>) : {};
  const get = (k: string) => b[k] ?? inner[k];
  const code = String(get("code") ?? "");
  const rawMsg = typeof b.message === "string" ? b.message : typeof inner.message === "string" ? inner.message : "";
  const problems: PdfProblem[] = Array.isArray(get("problems")) ? (get("problems") as PdfProblem[]) : [];
  const message = rawMsg || (status === 403 ? "You don't have permission to export orders." : "Could not export the orders.");
  if (code === "PROBLEMS_UNACKNOWLEDGED") return { kind: "PROBLEMS", message, problems };
  if (code === "SELECTION_CHANGED") return { kind: "SELECTION_CHANGED", message, problems, expected: Number(get("expected")), actual: Number(get("actual")) };
  if (code === "EXPORT_IN_PROGRESS") return { kind: "IN_PROGRESS", message, problems };
  if (code === "EXPORT_BUSY" || status === 429) return { kind: "BUSY", message, problems };
  if (code === "NOTHING_TO_EXPORT" || code === "EMPTY_SELECTION") return { kind: "NOTHING", message, problems };
  if (code === "TOO_MANY") return { kind: "TOO_MANY", message, problems };
  if (["COLUMN_FORBIDDEN", "BAD_COLUMN", "COLUMN_NOT_IN_LAYOUT", "TOO_WIDE", "TOO_MANY_COLUMNS", "NO_ITEM_COLUMNS"].includes(code)) return { kind: code === "COLUMN_FORBIDDEN" ? "FORBIDDEN" : "COLUMNS", message, problems };
  if (status === 403 || code === "NO_PERMISSION") return { kind: "FORBIDDEN", message: rawMsg || "You don't have permission to export orders.", problems };
  return { kind: "OTHER", message, problems };
}

export interface PdfOutcome {
  requested: number;
  included: number;
  skipped: number;
}

/** From the X-Export-* response headers. Missing / garbled numbers fall back to the request, never to a made-up success. */
export function outcomeFromHeaders(h: Record<string, unknown> | undefined, fallbackRequested: number): PdfOutcome {
  const num = (k: string, d: number) => {
    const n = Number(h?.[k]);
    return Number.isFinite(n) && n >= 0 ? n : d;
  };
  return { requested: num("x-export-requested", fallbackRequested), included: num("x-export-included", 0), skipped: num("x-export-skipped", 0) };
}

export function outcomeText(o: PdfOutcome, intent: PdfIntent): string {
  const noun = (n: number) => `${n} order${n === 1 ? "" : "s"}`;
  let t = `${intent === "PRINT" ? "Sent to print" : "Exported"} ${noun(o.included)}`;
  if (o.requested !== o.included) t += ` of ${o.requested}`;
  t += ".";
  if (o.skipped) t += ` ${o.skipped} skipped.`;
  return t;
}

export function fileNameFromDisposition(disposition: unknown, fallback = "orders.pdf"): string {
  const m = /filename="?([^";]+)"?/i.exec(typeof disposition === "string" ? disposition : "");
  const name = m?.[1]?.trim();
  return name && !/[\\/]/.test(name) ? name : fallback;
}

/** The sentence under the dialog title: what is about to be exported. */
export function selectionText(sel: PdfSelection): string {
  if (sel.kind === "ids") return `${sel.ids.length} selected order${sel.ids.length === 1 ? "" : "s"}`;
  const n = typeof sel.matchingTotal === "number" ? sel.matchingTotal : undefined;
  return n === undefined ? "All orders matching the current filters" : `All ${n} order${n === 1 ? "" : "s"} matching the current filters`;
}
