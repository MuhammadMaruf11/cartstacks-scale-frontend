// PHASE 12C-A-F1 - pure helpers for the Invoice Management screen (no React, no network, no imports) so they can be unit-tested
// with plain Node. The server does the searching / filtering / sorting / paging and decides what can be invoiced; this only
// shapes the request and the text shown. Every invoice figure is formatted from the cents the API sends (InvoiceView), with
// the same formatter the PDF uses, so the preview, the list and the PDF show the same numbers.

export const GENERATE_MAX_ORDERS = 50; // same cap as the backend (POST /invoices/generate)
export const DEFAULT_PAGE_SIZE = 20;
export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;

export const INVOICE_SORT_FIELDS = ["createdAt", "invoiceNumber", "orderNumber", "customerName", "total", "paymentStatus"] as const;
export type InvoiceSortField = (typeof INVOICE_SORT_FIELDS)[number];
export const ELIGIBLE_SORT_FIELDS = ["createdAt", "orderNumber", "customerName", "total"] as const;
export type EligibleSortField = (typeof ELIGIBLE_SORT_FIELDS)[number];

export const PAYMENT_STATUS_OPTIONS = [
  { value: "UNPAID", label: "Unpaid" },
  { value: "PARTIALLY_PAID", label: "Partially paid" },
  { value: "PAID", label: "Paid" },
  { value: "REFUNDED", label: "Refunded" },
  { value: "FAILED", label: "Failed" },
] as const;

export const ORDER_STATUS_OPTIONS = [
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "PROCESSING", label: "Processing" },
  { value: "READY_TO_SHIP", label: "Ready to ship" },
  { value: "SHIPPED", label: "Shipped" },
  { value: "COMPLETED", label: "Completed" },
  { value: "RETURNED", label: "Returned" },
  { value: "REFUNDED", label: "Refunded" },
  { value: "FAILED_DELIVERY", label: "Failed delivery" },
  { value: "CANCELLED", label: "Cancelled" },
] as const;

// ---------------------------------------------------------------------------------------------- API shapes
export interface InvoiceSummaryRow {
  key: string;
  label: string;
  value: string;
  emphasis: boolean;
}

export interface InvoiceViewDto {
  invoiceNumber: string;
  issuedAt: string;
  orderNumber: string;
  externalOrderNumber: string | null;
  platform: { name: string; orderId: string };
  storeName: string | null;
  seller: InvoiceBusinessDto | null;
  /** 12CF-Final: SNAPSHOT = the seller identity frozen when the invoice was issued; LIVE_LEGACY = an older invoice shown with the current business settings */
  sellerSource?: "SNAPSHOT" | "LIVE_LEGACY";
  customer: { name: string; phone: string; email: string | null };
  deliveryAddress: string;
  deliveryZone: string | null;
  items: Array<{ sl: number; name: string; sku: string | null; variation: string | null; unitPriceCents: number; quantity: number; lineTotalCents: number }>;
  totalQty: number;
  totals: { totalCents: number; paidCents: number; dueCents: number; amountKnown: boolean };
  /** the formatted totals block - printed verbatim by the PDF as well */
  summary: InvoiceSummaryRow[];
  payment: { method: string | null; status: string; statusLabel: string };
  courier: { name: string | null; trackingNumber: string | null };
  inWords: string;
  source: "SNAPSHOT" | "LIVE";
}

export interface InvoiceListRow {
  id: string;
  invoiceNumber: string;
  createdAt: string;
  orderId: string;
  orderNumber: string;
  orderStatus: string | null;
  platform: { name: string; orderId: string };
  customerName: string;
  customerPhone: string;
  totals: { totalCents: number; paidCents: number; dueCents: number; amountKnown: boolean };
  payment: { method: string | null; status: string; statusLabel: string };
}

export interface EligibleOrderRow {
  id: string;
  orderNumber: string;
  createdAt: string;
  status: string;
  paymentStatus: string;
  customerName: string;
  customerPhone: string;
  total: number;
  platform: { name: string; orderId: string };
}

export type GenerateOutcome = "CREATED" | "EXISTS" | "SKIPPED" | "FAILED";
export interface GenerateResult {
  requested: number;
  created: number;
  existing: number;
  skipped: number;
  failed: number;
  results: Array<{ orderId: string; orderNumber: string | null; outcome: GenerateOutcome; reason?: string; invoiceId?: string; invoiceNumber?: string }>;
}

// ---------------------------------------------------------------------------------------------- money
/** cents -> "1234.50". Identical to the backend's formatCents (the PDF's formatter). */
export function formatCents(cents: number): string {
  return (Number(cents || 0) / 100).toFixed(2);
}
export const tk = (cents: number) => `TK ${formatCents(cents)}`;

/** Paid / Due cell text: a legacy "partially paid" with no recorded amount says so instead of a made-up number. */
export function paidText(t: { paidCents: number; amountKnown: boolean }): string {
  return t.amountKnown ? tk(t.paidCents) : "Partial (not recorded)";
}
export function dueText(t: { dueCents: number; amountKnown: boolean }): string {
  return t.amountKnown ? tk(t.dueCents) : "Not recorded";
}

// ---------------------------------------------------------------------------------------------- request params
export interface ListState {
  page: number;
  pageSize: number;
  search: string;
  paymentStatus?: string;
  orderStatus?: string;
  platform?: string;
  /** inclusive Dhaka calendar days, YYYY-MM-DD */
  dateFrom?: string;
  dateTo?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export const initialListState = (): ListState => ({ page: 1, pageSize: DEFAULT_PAGE_SIZE, search: "" });

/** Query string params: blanks are dropped, the search is trimmed, and only whitelisted sort keys are sent. */
export function buildListParams<S extends string>(s: ListState, sortFields: readonly S[]): Record<string, string | number> {
  const p: Record<string, string | number> = { page: Math.max(1, Math.floor(s.page) || 1), limit: s.pageSize || DEFAULT_PAGE_SIZE };
  const search = s.search.trim().replace(/\s+/g, " ");
  if (search) p.search = search;
  for (const k of ["paymentStatus", "orderStatus", "platform", "dateFrom", "dateTo"] as const) {
    const v = s[k];
    if (typeof v === "string" && v.trim()) p[k] = v.trim();
  }
  if (s.sortBy && (sortFields as readonly string[]).includes(s.sortBy)) {
    p.sortBy = s.sortBy;
    p.sortOrder = s.sortOrder === "asc" ? "asc" : "desc";
  }
  return p;
}
export const buildInvoiceParams = (s: ListState) => buildListParams(s, INVOICE_SORT_FIELDS);

/**
 * 12CC: the filters of GET /invoices WITHOUT paging - what "export everything matching the filters" sends. Derived from
 * buildInvoiceParams, so the export can never apply a different filter than the list the user is looking at.
 */
export function buildInvoiceExportFilter(s: ListState): Record<string, string> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { page, limit, ...filters } = buildInvoiceParams(s);
  return Object.fromEntries(Object.entries(filters).map(([k, v]) => [k, String(v)]));
}

/** The part of the export filter that defines WHICH invoices match (sorting only changes the order, not the set). */
export function exportFilterIdentity(f: Record<string, string>): Record<string, string> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { sortBy, sortOrder, ...rest } = f;
  return rest;
}
export const buildEligibleParams = (s: ListState) => buildListParams(s, ELIGIBLE_SORT_FIELDS);

/** Changing a filter / search / sort goes back to page 1 (staying on page 7 of a different result set shows an empty page). */
export function applyFilterChange(s: ListState, patch: Partial<ListState>): ListState {
  return { ...s, ...patch, page: 1 };
}

/** antd Table onChange -> list state. Clicking a sorter a third time clears it (server default sort). */
export function applyTableChange(
  s: ListState,
  p: { current?: number; pageSize?: number },
  sorter: { field?: unknown; order?: "ascend" | "descend" | null } | undefined,
  sortFields: readonly string[],
): ListState {
  const field = typeof sorter?.field === "string" && sortFields.includes(sorter.field) ? sorter.field : undefined;
  const sortBy = field && sorter?.order ? field : undefined;
  const sortOrder = sortBy ? (sorter?.order === "ascend" ? "asc" : "desc") : undefined;
  const sortChanged = sortBy !== s.sortBy || sortOrder !== s.sortOrder;
  const sizeChanged = !!p.pageSize && p.pageSize !== s.pageSize;
  return {
    ...s,
    pageSize: p.pageSize || s.pageSize,
    sortBy,
    sortOrder,
    page: sortChanged || sizeChanged ? 1 : Math.max(1, p.current || 1),
  };
}

/** antd's controlled sort state for a column (so the arrow stays in step with the server sort). */
export function sortOrderFor(s: ListState, field: string): "ascend" | "descend" | null {
  if (s.sortBy !== field) return null;
  return s.sortOrder === "asc" ? "ascend" : "descend";
}

// ---------------------------------------------------------------------------------------------- generate selection
/** Merges a newly ticked selection into the current one, never beyond the cap. `truncated` tells the UI to say so. */
export function clampSelection(ids: string[], max: number = GENERATE_MAX_ORDERS): { ids: string[]; truncated: boolean } {
  const unique = [...new Set(ids.filter((x) => typeof x === "string" && x))];
  return { ids: unique.slice(0, max), truncated: unique.length > max };
}

export function generateButtonLabel(count: number): string {
  return count === 1 ? "Generate 1 invoice" : `Generate ${count} invoices`;
}

/** One-line outcome: "3 created, 1 already had an invoice, 2 skipped, 1 failed". Zero parts are left out. */
export function generateSummary(r: Pick<GenerateResult, "created" | "existing" | "skipped" | "failed">): string {
  const parts: string[] = [];
  if (r.created) parts.push(`${r.created} created`);
  if (r.existing) parts.push(`${r.existing} already had an invoice`);
  if (r.skipped) parts.push(`${r.skipped} skipped`);
  if (r.failed) parts.push(`${r.failed} failed`);
  return parts.length ? parts.join(", ") : "Nothing to generate";
}

/** The generate response's problems (skipped / failed rows) in the order they were requested, for the result list. */
export function problemRows(r: GenerateResult): GenerateResult["results"] {
  return r.results.filter((x) => x.outcome === "SKIPPED" || x.outcome === "FAILED");
}

/** "Black / M" and SKU as one muted line under a product name; '' when the line has neither. */
export function itemSubline(i: { sku: string | null; variation: string | null }): string {
  return [i.sku ? `SKU: ${i.sku}` : "", i.variation ? `Variation: ${i.variation}` : ""].filter(Boolean).join("   ");
}

// ---------------------------------------------------------------------------------------------- 12C-A-F2: business identity
// What the invoice prints about the business (name, logo, address, contact, registration numbers). Sent by the server inside the
// InvoiceView (`view.seller`) - the PDF is drawn from the same object.
export interface InvoiceBusinessDto {
  name: string;
  legalName?: string | null;
  addressLines: string[];
  phone: string | null;
  email: string | null;
  website?: string | null;
  logoUrl?: string | null;
  registrations?: Array<{ key: string; label: string; value: string }>;
  footerNote?: string | null;
}

/** The invoice date, pinned to Asia/Dhaka exactly like the PDF: "24 Nov 2026 (16:30)". */
export function invoiceDateText(iso: string): string {
  const d = new Date(iso);
  return (
    d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Dhaka" }) +
    ` (${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" })})`
  );
}

/** The header "Label: value" lines on the right of the invoice - same lines, same order and same text as the PDF. */
export function invoiceMetaLines(v: Pick<InvoiceViewDto, "invoiceNumber" | "orderNumber" | "platform" | "externalOrderNumber" | "issuedAt" | "payment" | "courier">): string[] {
  return [
    `Invoice No: ${v.invoiceNumber}`,
    ...(v.orderNumber ? [`Order No: ${v.orderNumber}`] : []),
    `Platform: ${v.platform.name}`,
    ...(v.platform.orderId ? [`Platform Order Ref: ${v.platform.orderId}`] : []),
    ...(v.externalOrderNumber ? [`External Order No: ${v.externalOrderNumber}`] : []),
    `Date: ${invoiceDateText(v.issuedAt)}`,
    ...(v.payment.method ? [`Payment Method: ${v.payment.method}`] : []),
    ...(v.payment.status ? [`Payment Status: ${v.payment.statusLabel}`] : []),
    ...(v.courier.name ? [`Courier: ${v.courier.name}`] : []),
    ...(v.courier.trackingNumber ? [`Tracking: ${v.courier.trackingNumber}`] : []),
  ];
}

/** The business lines on the left of the header (after the logo and name), same text as the PDF. `reg` lines are printed bold. */
export function invoiceBusinessLines(seller: InvoiceBusinessDto | null, storeName: string | null): Array<{ text: string; reg?: boolean }> {
  const s = seller;
  const name = s?.name || "CartStacks Scale";
  return [
    ...(s?.legalName && s.legalName !== name ? [{ text: s.legalName }] : []),
    ...(s?.addressLines ?? []).map((text) => ({ text })),
    ...(s?.phone ? [{ text: `Mobile: ${s.phone}` }] : []),
    ...(s?.email ? [{ text: `Email: ${s.email}` }] : []),
    ...(s?.website ? [{ text: `Web: ${s.website}` }] : []),
    ...(s?.registrations ?? []).map((r) => ({ text: `${r.label}: ${r.value}`, reg: true })),
    { text: `Sold By: ${storeName?.trim() || name}` },
  ];
}
