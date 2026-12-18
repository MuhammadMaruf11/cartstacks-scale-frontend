// PHASE 11EB-F - frontend rules for the order CRUD screens (website + third-party). PURE (no React, no imports), so it
// can be unit-tested with plain Node (`node --test tests/p11eb/order-crud.test.mjs`).
//
// Everything here MIRRORS the backend (backend/src/modules/orders/crud/order-crud.util.ts and dto/order-crud.dto.ts) so
// a form can tell the person what is wrong before a request is sent. It is a convenience, never a security control:
// the server validates every field again and its answer is always shown.
//
// Request shapes (corrected 11EB-F backend):
//   POST  /orders/third-party        CreateThirdPartyOrderDto
//   POST  /orders/third-party/bulk   { orders: CreateThirdPartyOrderDto[] }  (1..100, 200 + per-order result list)
//   PATCH /orders/third-party/:id    UpdateThirdPartyOrderDto  (+ optional expectedUpdatedAt, ISO date-time)
//   PATCH /orders/website/:id        customerName / customerPhone / customerEmail / shippingAddress / shippingAddressSnapshot
//   GET   /orders/third-party        page, limit, search, sourceName (EXACT, case-insensitive), status, paymentStatus, ...

export type OrderKind = "WEBSITE" | "THIRD_PARTY";

export const THIRD_PARTY_PLATFORMS = ["FACEBOOK", "INSTAGRAM", "WHATSAPP", "TIKTOK", "WEBSITE", "OTHER"] as const;
export const ADDRESS_SNAPSHOT_FIELDS = ["division", "district", "area", "postcode", "landmark"] as const;
export type AddressSnapshotField = (typeof ADDRESS_SNAPSHOT_FIELDS)[number];

export const MAX_ORDER_LINES = 50;
export const MAX_LINE_QUANTITY = 100_000;
export const MAX_BULK_ORDERS = 100;
export const MAX_MONEY_CENTS = 999_999_999_999; // DECIMAL(12,2)
const ADDRESS_FIELD_MAX = 100;

export const SOURCE_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 _.-]{1,58}[A-Za-z0-9]$/;
// Third-party phone rule (service) and website phone rule (UpdateOrderDto) differ slightly; each form uses its own.
export const THIRD_PARTY_PHONE_RE = /^\+?[0-9][0-9 -]{5,18}[0-9]$/;
export const WEBSITE_PHONE_RE = /^\+?[0-9][0-9\s-]{6,19}$/;
export const PHONE_MIN_DIGITS = 7;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/;

/** Statuses in which the recorded lines / figures of a third-party order may still be corrected (server rule). */
export const THIRD_PARTY_EDITABLE_STATUSES = ["PENDING", "CONFIRMED", "PROCESSING", "READY_TO_SHIP"] as const;

export interface Problem {
  field: string;
  message: string;
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

// ------------------------------------------------------------------------------------------------ response shapes

/**
 * Every successful API response is wrapped by the backend's TransformInterceptor: `{ success: true, data: <payload> }`.
 * The CRUD services return the payload itself:
 *   list    -> { data: Order[], meta: { total, page, limit, totalPages } }
 *   detail / create / update -> the order (items, payments, invoice, coupon included)
 *   bulk    -> BulkResponse
 */
export function unwrapEnvelope<T = unknown>(body: unknown): T {
  if (body && typeof body === "object" && (body as { success?: unknown }).success === true && "data" in (body as object)) {
    return (body as { data: T }).data;
  }
  return body as T;
}

/** An order as the API returns it (a Prisma row with items / payments / invoice). Screens read the fields they need. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type OrderRecord = Record<string, any>;

export interface OrderListPage<Row = OrderRecord> {
  data: Row[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

/** Rows + paging of a list response, tolerant of a missing meta (an empty list). */
export function readListPage<Row = OrderRecord>(payload: unknown): { rows: Row[]; total: number; page: number; limit: number; totalPages: number } {
  const p = (payload ?? {}) as Partial<OrderListPage<Row>>;
  const rows = Array.isArray(p.data) ? p.data : [];
  const m = p.meta;
  return {
    rows,
    total: Number(m?.total ?? rows.length),
    page: Number(m?.page ?? 1),
    limit: Number(m?.limit ?? rows.length),
    totalPages: Number(m?.totalPages ?? 1),
  };
}

// ------------------------------------------------------------------------------------------------ kind

/** Same single definition of "third-party order" as the server (importSource, or a third-party creation channel). */
export function orderKindOf(o: { importSource?: string | null; creationChannel?: string | null } | null | undefined): OrderKind {
  if (!o) return "WEBSITE";
  if (o.importSource) return "THIRD_PARTY";
  if (o.creationChannel === "CSV_IMPORT" || o.creationChannel === "THIRD_PARTY") return "THIRD_PARTY";
  return "WEBSITE";
}

// ------------------------------------------------------------------------------------------------ money

/** Exact integer cents of a non-negative amount with at most 2 decimals; null for anything else (server `importCents`). */
export function toCents(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  const scaled = value * 100;
  const cents = Math.round(scaled);
  if (Math.abs(scaled - cents) > 1e-6) return null;
  return cents <= MAX_MONEY_CENTS ? cents : null;
}

export const roundMoney = (n: number) => Math.round(n * 100) / 100;

export interface DraftLine {
  /** Stable React key only; never sent. */
  key: string;
  /** Exactly one of variationId / sku identifies the variation (a saved line keeps its variation id and no sku). */
  productVariationId?: string;
  sku?: string;
  /** Display only (product name / SKU of a saved line); never sent. */
  label?: string;
  quantity: number | null;
  unitPrice: number | null;
}

export interface DraftTotals {
  subtotal: number;
  discountAmount: number;
  deliveryCharge: number;
  total: number;
}

/** subtotal = sum(qty * unitPrice), total = subtotal - discount + delivery (exact cents). null while a figure is invalid. */
export function computeDraftTotals(
  lines: Array<Pick<DraftLine, "quantity" | "unitPrice">>,
  discountAmount: number | null | undefined,
  deliveryCharge: number | null | undefined,
): DraftTotals | null {
  let sub = 0;
  for (const l of lines) {
    const u = toCents(l.unitPrice);
    if (u === null || typeof l.quantity !== "number" || !Number.isInteger(l.quantity) || l.quantity < 1) return null;
    sub += u * l.quantity;
  }
  const d = toCents(discountAmount ?? 0);
  const dl = toCents(deliveryCharge ?? 0);
  if (d === null || dl === null || sub > MAX_MONEY_CENTS || d > sub) return null;
  const total = sub - d + dl;
  if (total > MAX_MONEY_CENTS) return null;
  return { subtotal: sub / 100, discountAmount: d / 100, deliveryCharge: dl / 100, total: total / 100 };
}

// ------------------------------------------------------------------------------------------------ field validators

export interface CustomerFields {
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  shippingAddress?: string;
}

/** `requireAll` (create): name, phone and address must be present; otherwise only the fields that are present are checked. */
export function customerProblems(input: CustomerFields, requireAll: boolean, phoneRe: RegExp = THIRD_PARTY_PHONE_RE): Problem[] {
  const p: Problem[] = [];
  const present = (k: keyof CustomerFields) => input[k] !== undefined;
  if (requireAll || present("customerName")) {
    const n = str(input.customerName);
    if (!n) p.push({ field: "customerName", message: "Enter the customer's name." });
    else if (n.length > 120) p.push({ field: "customerName", message: "The name can be at most 120 characters." });
  }
  if (requireAll || present("customerPhone")) {
    const ph = str(input.customerPhone);
    if (!phoneRe.test(ph) || ph.replace(/\D/g, "").length < PHONE_MIN_DIGITS) {
      p.push({ field: "customerPhone", message: "Enter a valid phone number (at least 7 digits)." });
    }
  }
  if (present("customerEmail") && str(input.customerEmail) !== "") {
    const e = str(input.customerEmail);
    if (!EMAIL_RE.test(e) || e.length > 200) p.push({ field: "customerEmail", message: "Enter a valid email address." });
  }
  if (requireAll || present("shippingAddress")) {
    const a = str(input.shippingAddress);
    if (a.length < 5) p.push({ field: "shippingAddress", message: "Enter the delivery address (at least 5 characters)." });
    else if (a.length > 500) p.push({ field: "shippingAddress", message: "The address can be at most 500 characters." });
  }
  return p;
}

export function addressSnapshotProblems(snap: Partial<Record<AddressSnapshotField, string>> | undefined): Problem[] {
  if (!snap) return [];
  const p: Problem[] = [];
  for (const k of ADDRESS_SNAPSHOT_FIELDS) {
    if (str(snap[k]).length > ADDRESS_FIELD_MAX) p.push({ field: `shippingAddressSnapshot.${k}`, message: `At most ${ADDRESS_FIELD_MAX} characters.` });
  }
  return p;
}

/** Only the known keys, trimmed, empty values dropped. undefined when nothing real is left (nothing is sent). */
export function cleanAddressSnapshot(snap: Partial<Record<AddressSnapshotField, string>> | undefined): Record<string, string> | undefined {
  if (!snap) return undefined;
  const out: Record<string, string> = {};
  for (const k of ADDRESS_SNAPSHOT_FIELDS) {
    const v = str(snap[k]);
    if (v) out[k] = v.slice(0, ADDRESS_FIELD_MAX);
  }
  return Object.keys(out).length ? out : undefined;
}

export function sourceNameProblem(v: unknown): string | null {
  return SOURCE_NAME_RE.test(str(v)) ? null : "Source name must be 3-60 characters: letters, numbers, space, . _ -";
}

export function externalOrderIdProblem(v: unknown): string | null {
  const id = str(v);
  if (!id) return "Enter the order ID from the source platform.";
  if (id.length > 120) return "The external order ID can be at most 120 characters.";
  if (CONTROL_CHARS_RE.test(id)) return "The external order ID must not contain line breaks or control characters.";
  return null;
}

/** http(s) URL with a protocol (class-validator IsUrl with require_protocol). Blank = not provided. */
export function sourceUrlProblem(v: unknown): string | null {
  const t = str(v);
  if (!t) return null;
  if (t.length > 500) return "The link can be at most 500 characters.";
  try {
    const u = new URL(t);
    return (u.protocol === "http:" || u.protocol === "https:") && u.hostname.includes(".") ? null : "The link must be a valid http(s) URL, e.g. https://example.com/order/1";
  } catch {
    return "The link must be a valid http(s) URL, e.g. https://example.com/order/1";
  }
}

export function lineProblems(lines: DraftLine[]): Problem[] {
  if (lines.length === 0) return [{ field: "items", message: "Add at least one item." }];
  const p: Problem[] = [];
  if (lines.length > MAX_ORDER_LINES) p.push({ field: "items", message: `An order can have at most ${MAX_ORDER_LINES} items.` });
  const seen = new Set<string>();
  lines.forEach((l, i) => {
    const id = str(l.productVariationId);
    const sku = str(l.sku);
    if ((id && sku) || (!id && !sku)) {
      p.push({ field: `items.${i}.sku`, message: "Enter the SKU (or the variation ID)." });
    } else {
      const key = id ? `v:${id}` : `s:${sku.toLowerCase()}`;
      if (seen.has(key)) p.push({ field: `items.${i}.sku`, message: "This variation is listed twice; combine the quantities." });
      seen.add(key);
      if (sku.length > 100) p.push({ field: `items.${i}.sku`, message: "The SKU can be at most 100 characters." });
      if (id && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
        p.push({ field: `items.${i}.sku`, message: "The variation ID must be a UUID." });
      }
    }
    if (typeof l.quantity !== "number" || !Number.isInteger(l.quantity) || l.quantity < 1 || l.quantity > MAX_LINE_QUANTITY) {
      p.push({ field: `items.${i}.quantity`, message: `Quantity must be a whole number from 1 to ${MAX_LINE_QUANTITY}.` });
    }
    if (toCents(l.unitPrice) === null) p.push({ field: `items.${i}.unitPrice`, message: "Enter the unit price (0 or more, at most 2 decimals)." });
  });
  return p;
}

// ------------------------------------------------------------------------------------------------ third-party draft

export interface ThirdPartyDraft {
  sourcePlatform?: string;
  sourceName: string;
  sourceUrl: string;
  externalOrderId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  shippingAddress: string;
  snapshot: Partial<Record<AddressSnapshotField, string>>;
  paymentMethod: string;
  externalStatus: string;
  externalPaymentStatus: string;
  lines: DraftLine[];
  discountAmount: number | null;
  deliveryCharge: number | null;
  /** Optional source-reported total, only a cross-check. null = not declared. */
  declaredTotal: number | null;
}

export const emptyThirdPartyDraft = (): ThirdPartyDraft => ({
  sourcePlatform: "OTHER",
  sourceName: "",
  sourceUrl: "",
  externalOrderId: "",
  customerName: "",
  customerPhone: "",
  customerEmail: "",
  shippingAddress: "",
  snapshot: {},
  paymentMethod: "",
  externalStatus: "",
  externalPaymentStatus: "",
  lines: [],
  discountAmount: null,
  deliveryCharge: null,
  declaredTotal: null,
});

const MAX_TEXT: Array<[keyof ThirdPartyDraft, number, string]> = [
  ["paymentMethod", 40, "Payment method"],
  ["externalStatus", 60, "External status"],
  ["externalPaymentStatus", 60, "External payment status"],
];

/** Every problem the server would report for this draft. `mode`: create checks identity too, edit does not (immutable). */
export function validateThirdPartyDraft(
  d: ThirdPartyDraft,
  mode: "create" | "edit",
  opts: { checkMoney?: boolean; originalPlatform?: string | null } = {},
): Problem[] {
  const checkMoney = opts.checkMoney ?? true;
  const p: Problem[] = [];
  if (mode === "create") {
    const sn = sourceNameProblem(d.sourceName);
    if (sn) p.push({ field: "sourceName", message: sn });
    const ex = externalOrderIdProblem(d.externalOrderId);
    if (ex) p.push({ field: "externalOrderId", message: ex });
  }
  // on edit the platform is only checked when the person changed it (older orders may carry another value)
  const platformChecked = mode === "create" || d.sourcePlatform !== (opts.originalPlatform ?? undefined);
  if (platformChecked && d.sourcePlatform !== undefined && !(THIRD_PARTY_PLATFORMS as readonly string[]).includes(d.sourcePlatform)) {
    p.push({ field: "sourcePlatform", message: "Choose a platform (the website channel is reserved for website orders)." });
  }
  const url = sourceUrlProblem(d.sourceUrl);
  if (url) p.push({ field: "sourceUrl", message: url });
  p.push(...customerProblems(d, true));
  p.push(...addressSnapshotProblems(d.snapshot));
  for (const [k, max, label] of MAX_TEXT) {
    if (str(d[k]).length > max) p.push({ field: String(k), message: `${label} can be at most ${max} characters.` });
  }
  if (checkMoney) {
    p.push(...lineProblems(d.lines));
    for (const [field, v, label] of [
      ["discountAmount", d.discountAmount, "Discount"],
      ["deliveryCharge", d.deliveryCharge, "Delivery charge"],
      ["total", d.declaredTotal, "Total"],
    ] as const) {
      if (v !== null && toCents(v) === null) p.push({ field, message: `${label} must be 0 or more with at most 2 decimals.` });
    }
    if (!p.some((x) => x.field === "items" || x.field.startsWith("items.") || x.field === "discountAmount" || x.field === "deliveryCharge" || x.field === "total")) {
      const t = computeDraftTotals(d.lines, d.discountAmount, d.deliveryCharge);
      if (!t) p.push({ field: "discountAmount", message: "The discount cannot be more than the items subtotal." });
      else if (d.declaredTotal !== null && toCents(d.declaredTotal) !== Math.round(t.total * 100)) {
        p.push({ field: "total", message: "Total must equal subtotal - discount + delivery charge (or leave it blank)." });
      }
    }
  }
  return p;
}

const optText = (v: string) => (str(v) === "" ? undefined : str(v));

function lineBody(l: DraftLine) {
  const id = str(l.productVariationId);
  return {
    ...(id ? { productVariationId: id } : { sku: str(l.sku) }),
    quantity: l.quantity as number,
    unitPrice: roundMoney(l.unitPrice as number),
  };
}

/** Body of POST /orders/third-party (and one element of POST /orders/third-party/bulk). Blank optional fields are omitted. */
export function buildThirdPartyCreateBody(d: ThirdPartyDraft) {
  const snapshot = cleanAddressSnapshot(d.snapshot);
  return {
    sourcePlatform: d.sourcePlatform || undefined,
    sourceName: str(d.sourceName),
    sourceUrl: optText(d.sourceUrl),
    externalOrderId: str(d.externalOrderId),
    customerName: str(d.customerName),
    customerPhone: str(d.customerPhone),
    customerEmail: optText(d.customerEmail),
    shippingAddress: str(d.shippingAddress),
    shippingAddressSnapshot: snapshot,
    items: d.lines.map(lineBody),
    discountAmount: d.discountAmount === null ? undefined : roundMoney(d.discountAmount),
    deliveryCharge: d.deliveryCharge === null ? undefined : roundMoney(d.deliveryCharge),
    total: d.declaredTotal === null ? undefined : roundMoney(d.declaredTotal),
    paymentMethod: optText(d.paymentMethod),
    externalStatus: optText(d.externalStatus),
    externalPaymentStatus: optText(d.externalPaymentStatus),
  };
}

// ------------------------------------------------------------------------------------------------ third-party edit

/** The order as the detail endpoint returns it (only the fields the edit screen reads). */
export interface ThirdPartyOrderView {
  id: string;
  status: string;
  paymentStatus: string;
  updatedAt: string;
  sourcePlatform?: string | null;
  sourceName?: string | null;
  sourceUrl?: string | null;
  importSource?: string | null;
  externalOrderId?: string | null;
  externalStatus?: string | null;
  externalPaymentStatus?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  customerEmail?: string | null;
  shippingAddress?: string | null;
  shippingAddressSnapshot?: Record<string, unknown> | null;
  // The API returns the payment method text as `paymentMethodSnapshot`; the edit body calls it `paymentMethod`.
  paymentMethodSnapshot?: string | null;
  discountAmount?: number | string | null;
  deliveryCharge?: number | string | null;
  invoice?: unknown;
  payments?: unknown[] | null;
  items?: Array<{
    productVariationId?: string | null;
    productNameSnapshot?: string | null;
    skuSnapshot?: string | null;
    quantity: number;
    unitPrice: number | string;
  }> | null;
}

/** null = lines / amounts may be edited; otherwise the reason (mirrors the server's thirdPartyMoneyEditBlocker). */
export function thirdPartyMoneyEditBlocker(o: Pick<ThirdPartyOrderView, "status" | "paymentStatus" | "invoice" | "payments">): string | null {
  if (!(THIRD_PARTY_EDITABLE_STATUSES as readonly string[]).includes(o.status)) {
    return `Items and amounts can only be edited while the order is ${THIRD_PARTY_EDITABLE_STATUSES.join(" / ")} (this order is ${o.status}).`;
  }
  if (o.invoice) return "An invoice has already been issued for this order; items and amounts can no longer be edited.";
  if (o.paymentStatus !== "UNPAID" || (o.payments ?? []).length > 0) {
    return "A payment is already recorded for this order; items and amounts can no longer be edited.";
  }
  return null;
}

let keyCounter = 0;
export const newLineKey = () => `l${Date.now().toString(36)}${(keyCounter++).toString(36)}`;

export const emptyLine = (): DraftLine => ({ key: newLineKey(), sku: "", quantity: 1, unitPrice: null });

/** Edit-form starting state from the loaded order. Lines are identified by variation id (always known on a saved order). */
export function draftFromOrder(o: ThirdPartyOrderView): ThirdPartyDraft {
  const snap = (o.shippingAddressSnapshot ?? {}) as Record<string, unknown>;
  const snapshot: Partial<Record<AddressSnapshotField, string>> = {};
  for (const k of ADDRESS_SNAPSHOT_FIELDS) if (typeof snap[k] === "string") snapshot[k] = snap[k] as string;
  return {
    // unchanged unless the person picks another platform (an order with no recorded platform stays that way)
    sourcePlatform: o.sourcePlatform ?? undefined,
    sourceName: o.sourceName ?? o.importSource ?? "",
    sourceUrl: o.sourceUrl ?? "",
    externalOrderId: o.externalOrderId ?? "",
    customerName: o.customerName ?? "",
    customerPhone: o.customerPhone ?? "",
    customerEmail: o.customerEmail ?? "",
    shippingAddress: o.shippingAddress ?? "",
    snapshot,
    paymentMethod: o.paymentMethodSnapshot ?? "",
    externalStatus: o.externalStatus ?? "",
    externalPaymentStatus: o.externalPaymentStatus ?? "",
    lines: (o.items ?? []).map((i) => ({
      key: newLineKey(),
      productVariationId: i.productVariationId ?? undefined,
      // an order line whose variation was removed has no id left: keep its SKU so the line still identifies something
      sku: i.productVariationId ? undefined : (i.skuSnapshot ?? ""),
      label: [i.productNameSnapshot, i.skuSnapshot].filter(Boolean).join(" · ") || undefined,
      quantity: i.quantity,
      unitPrice: Number(i.unitPrice),
    })),
    discountAmount: Number(o.discountAmount ?? 0),
    deliveryCharge: Number(o.deliveryCharge ?? 0),
    declaredTotal: null,
  };
}

const sameSnapshot = (a: Record<string, string> | undefined, b: Record<string, unknown> | null | undefined) =>
  JSON.stringify(a ?? null) === JSON.stringify(cleanAddressSnapshot(b as Partial<Record<AddressSnapshotField, string>>) ?? null);

export interface ThirdPartyPatchResult {
  /** PATCH body. Only changed fields, plus expectedUpdatedAt (the updatedAt the editor loaded). */
  body: Record<string, unknown>;
  /** Names of the changed fields (no values). Empty = nothing to send. */
  changed: string[];
  /** True when the body carries items / discountAmount / deliveryCharge (needs orders.edit_pricing). */
  touchesMoney: boolean;
}

/** Optional fields that already hold a value cannot be blanked through the API; say so instead of silently ignoring it. */
export function clearedFieldProblems(order: ThirdPartyOrderView, d: ThirdPartyDraft): Problem[] {
  const p: Problem[] = [];
  for (const [field, cur, next, label] of [
    ["customerEmail", order.customerEmail, d.customerEmail, "Email"],
    ["sourceUrl", order.sourceUrl, d.sourceUrl, "Source link"],
    ["externalStatus", order.externalStatus, d.externalStatus, "External status"],
    ["externalPaymentStatus", order.externalPaymentStatus, d.externalPaymentStatus, "External payment status"],
    ["paymentMethod", order.paymentMethodSnapshot, d.paymentMethod, "Payment method"],
  ] as const) {
    if (str(cur) !== "" && str(next) === "") p.push({ field, message: `${label} cannot be cleared once it is set; change it to another value.` });
  }
  return p;
}

/**
 * Builds the PATCH body from the loaded order and the edited draft.
 *  - sends only fields that really changed (the server answers 400 "Nothing to update" for a no-op);
 *  - NEVER sends identity (sourceName / externalOrderId), customerId, status or paymentStatus (server rejects them);
 *  - items / discountAmount / deliveryCharge only when `allowMoney` (orders.edit_pricing AND the order is still editable);
 *    items are always sent as a whole list when any line or the discount/delivery changed, because the server
 *    recomputes the totals from the list it stores;
 *  - always sends expectedUpdatedAt = order.updatedAt so a concurrent change answers 409 instead of being overwritten.
 */
export function buildThirdPartyPatch(order: ThirdPartyOrderView, d: ThirdPartyDraft, opts: { allowMoney: boolean }): ThirdPartyPatchResult {
  const body: Record<string, unknown> = {};
  const changed: string[] = [];
  const set = (k: string, v: unknown) => {
    body[k] = v;
    changed.push(k);
  };
  // required fields: a changed value is sent (a blank is caught by validation before this runs)
  for (const [k, cur, next] of [
    ["customerName", order.customerName, d.customerName],
    ["customerPhone", order.customerPhone, d.customerPhone],
    ["shippingAddress", order.shippingAddress, d.shippingAddress],
  ] as const) {
    if (str(next) !== str(cur)) set(k, str(next));
  }
  // optional text fields: only a non-empty changed value is sent. Clearing one is refused by clearedFieldProblems()
  // (the API has no clean "clear" for them: a blank fails validation and `null` is not a documented contract).
  for (const [k, cur, next] of [
    ["customerEmail", order.customerEmail, d.customerEmail],
    ["sourceUrl", order.sourceUrl, d.sourceUrl],
    ["externalStatus", order.externalStatus, d.externalStatus],
    ["externalPaymentStatus", order.externalPaymentStatus, d.externalPaymentStatus],
    ["paymentMethod", order.paymentMethodSnapshot, d.paymentMethod],
  ] as const) {
    if (str(next) !== "" && str(next) !== str(cur)) set(k, str(next));
  }
  if (d.sourcePlatform && d.sourcePlatform !== (order.sourcePlatform ?? undefined)) set("sourcePlatform", d.sourcePlatform);
  // the structured address: sending {} clears it (the server drops an empty snapshot)
  const snap = cleanAddressSnapshot(d.snapshot);
  if (!sameSnapshot(snap, order.shippingAddressSnapshot)) set("shippingAddressSnapshot", snap ?? {});

  let touchesMoney = false;
  if (opts.allowMoney) {
    const origLines = (order.items ?? []).map((i) => `${i.productVariationId ?? ""}|${i.quantity}|${toCents(Number(i.unitPrice))}`);
    const newLines = d.lines.map((l) => `${str(l.productVariationId)}|${l.quantity}|${toCents(l.unitPrice)}`);
    const linesChanged = origLines.length !== newLines.length || origLines.some((x, i) => x !== newLines[i]);
    const discountChanged = d.discountAmount !== null && toCents(d.discountAmount) !== toCents(Number(order.discountAmount ?? 0));
    const deliveryChanged = d.deliveryCharge !== null && toCents(d.deliveryCharge) !== toCents(Number(order.deliveryCharge ?? 0));
    if (linesChanged) set("items", d.lines.map(lineBody));
    if (discountChanged) set("discountAmount", roundMoney(d.discountAmount as number));
    if (deliveryChanged) set("deliveryCharge", roundMoney(d.deliveryCharge as number));
    touchesMoney = linesChanged || discountChanged || deliveryChanged;
    // `total` is only a cross-check and is only accepted together with a money change
    if (touchesMoney && d.declaredTotal !== null) body.total = roundMoney(d.declaredTotal);
  }
  if (changed.length) body.expectedUpdatedAt = order.updatedAt;
  return { body, changed, touchesMoney };
}

// ------------------------------------------------------------------------------------------------ website edit

export interface WebsiteDetailsDraft extends CustomerFields {
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  shippingAddress: string;
  snapshot: Partial<Record<AddressSnapshotField, string>>;
  // 11EG: sales-platform info, editable on a STAFF-ENTERED order only (a storefront checkout keeps its channel).
  sourcePlatform?: string;
  sourceName?: string;
  sourceUrl?: string;
}

export function websiteProblems(d: WebsiteDetailsDraft): Problem[] {
  const out = [...customerProblems(d, true, WEBSITE_PHONE_RE), ...addressSnapshotProblems(d.snapshot)];
  const url = str(d.sourceUrl);
  if (url && !/^https?:\/\/\S+$/i.test(url)) out.push({ field: "sourceUrl", message: "Enter a full link starting with http:// or https://" } as Problem);
  if (str(d.sourceName).length > 60) out.push({ field: "sourceName", message: "Platform name is longer than 60 characters" } as Problem);
  return out;
}

/** PATCH /orders/website/:id body: only changed fields. Empty object = nothing to send (the server would answer 400). */
export function buildWebsitePatch(
  order: { customerName?: string | null; customerPhone?: string | null; customerEmail?: string | null; shippingAddress?: string | null; shippingAddressSnapshot?: Record<string, unknown> | null; createdById?: string | null; sourcePlatform?: string | null; sourceName?: string | null; sourceUrl?: string | null },
  d: WebsiteDetailsDraft,
): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if (str(d.customerName) !== str(order.customerName)) body.customerName = str(d.customerName);
  if (str(d.customerPhone) !== str(order.customerPhone)) body.customerPhone = str(d.customerPhone);
  if (str(d.customerEmail) !== str(order.customerEmail) && str(d.customerEmail) !== "") body.customerEmail = str(d.customerEmail);
  if (str(d.shippingAddress) !== str(order.shippingAddress)) body.shippingAddress = str(d.shippingAddress);
  const snap = cleanAddressSnapshot(d.snapshot);
  if (!sameSnapshot(snap, order.shippingAddressSnapshot)) body.shippingAddressSnapshot = snap ?? {};
  // platform info: only for a staff-entered order, only changed values, blanks never sent (they cannot clear a value)
  if (order.createdById) {
    if (d.sourcePlatform && d.sourcePlatform !== (order.sourcePlatform ?? "")) body.sourcePlatform = d.sourcePlatform;
    if (str(d.sourceName) && str(d.sourceName) !== str(order.sourceName)) body.sourceName = str(d.sourceName);
    if (str(d.sourceUrl) && str(d.sourceUrl) !== str(order.sourceUrl)) body.sourceUrl = str(d.sourceUrl);
  }
  return body;
}

/** Items of a website order are editable only while PENDING and UNPAID (server rule), and never for third-party orders. */
export function websiteItemsEditable(o: { status?: string; paymentStatus?: string; importSource?: string | null; creationChannel?: string | null }): boolean {
  return orderKindOf(o) === "WEBSITE" && o.status === "PENDING" && o.paymentStatus === "UNPAID";
}

// ------------------------------------------------------------------------------------------------ list query

export interface OrderListFilters {
  page?: number;
  limit?: number;
  search?: string;
  /** Third-party list only: exact (case-insensitive) source name. Never sent for the website list. */
  sourceName?: string;
  status?: string;
  paymentStatus?: string;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: "createdAt" | "total" | "orderNumber" | "status";
  sortOrder?: "asc" | "desc";
}

export const ORDER_PAGE_SIZES = [10, 20, 50, 100];

/** Query string params of the kind-specific list endpoints: trimmed, blanks dropped, page/limit bounded. */
export function buildOrderListParams(kind: OrderKind, f: OrderListFilters): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  out.page = Math.max(1, Math.floor(Number(f.page) || 1));
  out.limit = Math.min(100, Math.max(1, Math.floor(Number(f.limit) || 20)));
  const put = (k: string, v: string | undefined) => {
    const t = (v ?? "").trim();
    if (t) out[k] = t;
  };
  put("search", f.search);
  if (kind === "THIRD_PARTY") put("sourceName", f.sourceName);
  put("status", f.status);
  put("paymentStatus", f.paymentStatus);
  put("dateFrom", f.dateFrom);
  put("dateTo", f.dateTo);
  if (f.sortBy) out.sortBy = f.sortBy;
  if (f.sortOrder) out.sortOrder = f.sortOrder;
  return out;
}

// ------------------------------------------------------------------------------------------------ bulk create

export interface BulkSource {
  sourceName: string;
  sourcePlatform: string;
  sourceUrl: string;
}

export interface BulkParseResult {
  orders: Array<Record<string, unknown>>;
  /** Problems found per row (0-based index into `orders`), before anything is sent. */
  rowProblems: Array<{ index: number; externalOrderId: string | null; messages: string[] }>;
  /** Problems with the input as a whole (bad JSON, empty, too many). */
  fatal: string | null;
}

const ROW_KEYS = new Set([
  "externalOrderId", "customerName", "customerPhone", "customerEmail", "shippingAddress", "shippingAddressSnapshot", "items",
  "discountAmount", "deliveryCharge", "total", "paymentMethod", "externalStatus", "externalPaymentStatus", "sourceUrl",
]);

/**
 * Parses the pasted / uploaded JSON array and applies the ONE shared source (name / platform / optional link) to every
 * row, so a bulk request is always "orders of one source". A row that carries its own sourceName or sourcePlatform is
 * flagged instead of silently overridden. Unknown keys are flagged (the server rejects them with 400 for the whole request).
 */
export function parseBulkOrders(text: string, source: BulkSource): BulkParseResult {
  const empty = (fatal: string): BulkParseResult => ({ orders: [], rowProblems: [], fatal });
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return empty("That is not valid JSON. Paste an array of orders: [ { ... }, { ... } ].");
  }
  const rows = Array.isArray(raw) ? raw : raw && typeof raw === "object" && Array.isArray((raw as { orders?: unknown }).orders) ? (raw as { orders: unknown[] }).orders : null;
  if (!rows) return empty("Expected a JSON array of orders (or an object with an \"orders\" array).");
  if (rows.length === 0) return empty("The list is empty. Add at least one order.");
  if (rows.length > MAX_BULK_ORDERS) return empty(`At most ${MAX_BULK_ORDERS} orders per request (this has ${rows.length}). Split it into smaller batches.`);

  const srcProblem = sourceNameProblem(source.sourceName);
  if (srcProblem) return empty(srcProblem);
  const urlProblem = sourceUrlProblem(source.sourceUrl);
  if (urlProblem) return empty(urlProblem);

  const orders: Array<Record<string, unknown>> = [];
  const rowProblems: BulkParseResult["rowProblems"] = [];
  const seen = new Set<string>();
  rows.forEach((r, index) => {
    const messages: string[] = [];
    const o = r && typeof r === "object" && !Array.isArray(r) ? ({ ...(r as Record<string, unknown>) } as Record<string, unknown>) : null;
    if (!o) {
      orders.push({});
      rowProblems.push({ index, externalOrderId: null, messages: ["Each order must be a JSON object."] });
      return;
    }
    for (const k of Object.keys(o)) {
      if (k === "sourceName" || k === "sourcePlatform") {
        if (str(o[k]) !== "" && str(o[k]) !== (k === "sourceName" ? source.sourceName.trim() : source.sourcePlatform)) {
          messages.push(`${k} must match the source chosen above (one source per request); remove it from the row.`);
        }
        delete o[k];
      } else if (!ROW_KEYS.has(k)) {
        messages.push(`"${k}" is not a supported field.`);
      }
    }
    const withSource: Record<string, unknown> = {
      ...o,
      sourceName: source.sourceName.trim(),
      sourcePlatform: source.sourcePlatform || undefined,
      ...(str(o.sourceUrl) === "" && str(source.sourceUrl) !== "" ? { sourceUrl: str(source.sourceUrl) } : {}),
    };
    const exId = typeof o.externalOrderId === "string" ? o.externalOrderId.trim() || null : null;
    const idProblem = externalOrderIdProblem(o.externalOrderId);
    if (idProblem) messages.push(idProblem);
    else if (exId) {
      if (seen.has(exId)) messages.push("This external order ID appears more than once in the list.");
      seen.add(exId);
    }
    const items = Array.isArray(o.items) ? (o.items as Array<Record<string, unknown>>) : null;
    if (!items) messages.push("items must be a list.");
    const draft: DraftLine[] = (items ?? []).map((l, i) => ({
      key: String(i),
      productVariationId: typeof l?.productVariationId === "string" ? l.productVariationId : undefined,
      sku: typeof l?.sku === "string" ? l.sku : undefined,
      quantity: typeof l?.quantity === "number" ? l.quantity : null,
      unitPrice: typeof l?.unitPrice === "number" ? l.unitPrice : null,
    }));
    if (items) messages.push(...lineProblems(draft).map((p) => p.message));
    messages.push(
      ...customerProblems(
        {
          customerName: typeof o.customerName === "string" ? o.customerName : "",
          customerPhone: typeof o.customerPhone === "string" ? o.customerPhone : "",
          customerEmail: typeof o.customerEmail === "string" ? o.customerEmail : undefined,
          shippingAddress: typeof o.shippingAddress === "string" ? o.shippingAddress : "",
        },
        true,
      ).map((p) => p.message),
    );
    if (items && !messages.length) {
      const num = (v: unknown) => (typeof v === "number" ? v : v === undefined ? null : NaN);
      const t = computeDraftTotals(draft, num(o.discountAmount) as number | null, num(o.deliveryCharge) as number | null);
      if (!t) messages.push("The figures are not valid (check the prices, discount and delivery charge).");
      else if (o.total !== undefined && toCents(o.total) !== Math.round(t.total * 100)) {
        messages.push("total must equal subtotal - discount + delivery charge (or leave it out).");
      }
    }
    orders.push(withSource);
    if (messages.length) rowProblems.push({ index, externalOrderId: exId, messages: [...new Set(messages)] });
  });
  return { orders, rowProblems, fatal: null };
}

export type BulkResultStatus = "CREATED" | "DUPLICATE" | "INVALID" | "FAILED";

export interface BulkResponse {
  total: number;
  created: number;
  duplicates: number;
  invalid: number;
  failed: number;
  results: Array<{ index: number; externalOrderId: string | null; status: BulkResultStatus; orderId?: string; orderNumber?: string; errors?: string[] }>;
}

/** Rows worth retrying after a bulk run: INVALID and FAILED (a DUPLICATE already exists; a CREATED one must not be re-sent). */
export function retryableBulkIndexes(res: Pick<BulkResponse, "results">): number[] {
  return res.results.filter((r) => r.status === "INVALID" || r.status === "FAILED").map((r) => r.index);
}

/** One-line outcome text for the result banner. */
export function bulkSummaryText(res: Pick<BulkResponse, "total" | "created" | "duplicates" | "invalid" | "failed">): string {
  const parts = [`${res.created} of ${res.total} created`];
  if (res.duplicates) parts.push(`${res.duplicates} already existed`);
  if (res.invalid) parts.push(`${res.invalid} invalid`);
  if (res.failed) parts.push(`${res.failed} failed`);
  return parts.join(" · ");
}
