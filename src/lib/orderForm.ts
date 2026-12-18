// PHASE 11EK - the ONE order form (Create Order / Edit Order, Website and third-party). PURE (no React, no imports) so the
// rules run under plain Node tests. The component only renders these values; validation, totals and the request bodies are all
// built here, mirroring what the server enforces (the server re-checks everything and is always the authority).

// Import-free on purpose (runs under plain Node tests). These three mirror lib/orderPlatformRules.ts, which tests/p11ek verifies.
const WEBSITE_PLATFORM = "BIKUBUY";
const CHANNEL_DEFAULT_NAME: Record<string, string> = { FACEBOOK: "Facebook", INSTAGRAM: "Instagram", WHATSAPP: "WhatsApp", TIKTOK: "TikTok" };
const needsPlatformName = (channel: string) => channel === "WEBSITE" || channel === "OTHER";

export type FormKind = "WEBSITE" | "THIRD_PARTY";

export interface FormLine {
  /** stable React key */
  key: string;
  productId?: string;
  productVariationId?: string;
  sku: string;
  name: string;
  /** variation label such as "Red / M" */
  label?: string | null;
  quantity: number;
  /** the price shown / sent; null = not known yet (website: the server prices a new line) */
  unitPrice: number | null;
  /** the user typed a price (a website line sends its price only then: otherwise the server keeps / quotes it) */
  priceEdited: boolean;
  stock?: number | null;
}

export interface OrderFormValues {
  sourcePlatform: string; // BIKUBUY = Website
  sourceName: string;
  sourceUrl: string;
  externalOrderId: string;

  customerName: string;
  customerPhone: string;
  customerEmail: string;
  shippingAddress: string;
  division: string;
  district: string;
  area: string;
  postcode: string;
  landmark: string;

  lines: FormLine[];

  discountAmount: number | null;
  deliveryCharge: number | null;
  platformFee: number | null;
  /** website create: send the typed discount / delivery / fee instead of letting the server quote them */
  adjustPricing: boolean;

  paymentMethod: string;
  externalStatus: string;
  externalPaymentStatus: string;

  // website-only options (create)
  deliveryZoneId: string;
  couponCode: string;
  customerId: string;
  initialStatus: "PENDING" | "CONFIRMED";
  initialPaymentStatus: "UNPAID" | "PARTIALLY_PAID" | "PAID";
  paymentAmount: number | null;
  orderNumberMode: "AUTO" | "MANUAL";
  manualOrderNumber: string;

  // edit-only
  confirmConvertToWebsite: boolean;
}

export const emptyForm = (): OrderFormValues => ({
  sourcePlatform: "",
  sourceName: "",
  sourceUrl: "",
  externalOrderId: "",
  customerName: "",
  customerPhone: "",
  customerEmail: "",
  shippingAddress: "",
  division: "",
  district: "",
  area: "",
  postcode: "",
  landmark: "",
  lines: [],
  discountAmount: null,
  deliveryCharge: null,
  platformFee: null,
  adjustPricing: false,
  paymentMethod: "",
  externalStatus: "",
  externalPaymentStatus: "",
  deliveryZoneId: "",
  couponCode: "",
  customerId: "",
  initialStatus: "PENDING",
  initialPaymentStatus: "UNPAID",
  paymentAmount: null,
  orderNumberMode: "AUTO",
  manualOrderNumber: "",
  confirmConvertToWebsite: false,
});

// ------------------------------------------------------------------------------------------------------------ money
export const toCents = (n: number | null | undefined): number => Math.round(Number(n ?? 0) * 100);
export const isMoney = (n: unknown): n is number =>
  typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 9_999_999_999.99 && Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;

export interface FormTotals {
  subtotal: number;
  discount: number;
  delivery: number;
  platformFee: number;
  total: number;
}

/** total = items - discount + delivery + platform fee, exact integer cents (same formula as the server). */
export function computeFormTotals(v: Pick<OrderFormValues, "lines" | "discountAmount" | "deliveryCharge" | "platformFee">): FormTotals {
  const sub = v.lines.reduce((s, l) => s + toCents(l.unitPrice) * (Number.isFinite(l.quantity) ? l.quantity : 0), 0);
  const discount = toCents(v.discountAmount);
  const delivery = toCents(v.deliveryCharge);
  const fee = toCents(v.platformFee);
  return { subtotal: sub / 100, discount: discount / 100, delivery: delivery / 100, platformFee: fee / 100, total: (sub - discount + delivery + fee) / 100 };
}

// ------------------------------------------------------------------------------------------------------- order -> form
const s = (x: unknown) => (x === null || x === undefined ? "" : String(x));
const n = (x: unknown): number | null => (x === null || x === undefined || x === "" ? null : Number(x));

/** Builds the form values from an order as GET /orders/:id returns it. */
export function formFromOrder(o: any): OrderFormValues {
  const snap = (o?.shippingAddressSnapshot ?? {}) as Record<string, unknown>;
  const thirdParty = !!o?.importSource || o?.creationChannel === "CSV_IMPORT" || o?.creationChannel === "THIRD_PARTY";
  return {
    ...emptyForm(),
    sourcePlatform: thirdParty ? s(o?.sourcePlatform) || "OTHER" : WEBSITE_PLATFORM,
    sourceName: thirdParty ? s(o?.sourceName ?? o?.importSource) : "",
    sourceUrl: s(o?.sourceUrl),
    externalOrderId: s(o?.externalOrderId),
    customerName: s(o?.customerName),
    customerPhone: s(o?.customerPhone),
    customerEmail: s(o?.customerEmail),
    shippingAddress: s(o?.shippingAddress),
    division: s(snap.division),
    district: s(snap.district),
    area: s(snap.area),
    postcode: s(snap.postcode),
    landmark: s(snap.landmark),
    lines: (o?.items ?? []).map((i: any, idx: number): FormLine => ({
      key: s(i.id) || `line-${idx}`,
      productId: s(i.productId) || undefined,
      productVariationId: s(i.productVariationId) || undefined,
      sku: s(i.skuSnapshot ?? i.productVariation?.sku),
      name: s(i.productNameSnapshot ?? i.product?.name),
      label: s(i.variationLabelSnapshot) || null,
      quantity: Number(i.quantity) || 1,
      unitPrice: n(i.unitPrice),
      priceEdited: false,
      stock: i.productVariation?.inventory?.quantity ?? null,
    })),
    discountAmount: n(o?.discountAmount) ?? 0,
    deliveryCharge: n(o?.deliveryCharge) ?? 0,
    platformFee: n(o?.platformFee) ?? 0,
    paymentMethod: s(o?.paymentMethodSnapshot),
    externalStatus: s(o?.externalStatus),
    externalPaymentStatus: s(o?.externalPaymentStatus),
    deliveryZoneId: s(o?.deliveryZoneId),
  };
}

// ----------------------------------------------------------------------------------------------------------- validate
const PHONE_RE = /^\+?[0-9][0-9\s-]{6,19}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SOURCE_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 _.-]{1,58}[A-Za-z0-9]$/;
const MAX_LINES = 50;
const MAX_QTY = 100_000;

export interface ValidateCtx {
  mode: "create" | "edit";
  /** the kind the order will have after saving (create: from the platform; edit: Website after a conversion) */
  target: FormKind;
  /** edit: the platform cannot change (website order / third-party order past Confirmed), so it is not validated */
  platformLocked?: boolean;
  /** edit of a third-party order that is being converted to Website (needs the confirmation, no platform name) */
  converting?: boolean;
}

export type FormErrors = Record<string, string>;

export function validateOrderForm(v: OrderFormValues, ctx: ValidateCtx): FormErrors {
  const e: FormErrors = {};
  const website = ctx.target === "WEBSITE";

  if (!ctx.platformLocked) {
    if (!v.sourcePlatform) e.sourcePlatform = "Choose the platform of this order";
    else if (!website && !ctx.converting) {
      const name = (v.sourceName.replace(/\s+/g, " ").trim() || CHANNEL_DEFAULT_NAME[v.sourcePlatform]) ?? "";
      if (!name) e.sourceName = needsPlatformName(v.sourcePlatform) ? "Enter the platform name (for example Daraz)" : "Enter the platform name";
      else if (!SOURCE_NAME_RE.test(name)) e.sourceName = "3-60 characters: letters, numbers, space, . _ -";
    }
  }
  if (v.sourceUrl.trim()) {
    try {
      const u = new URL(v.sourceUrl.trim());
      if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("protocol");
    } catch {
      e.sourceUrl = "Enter a full link starting with https://";
    }
  }
  if (ctx.mode === "create" && !website && v.externalOrderId.trim().length > 120) e.externalOrderId = "At most 120 characters";

  if (!v.customerName.trim()) e.customerName = "Enter the customer's name";
  else if (v.customerName.trim().length > 120) e.customerName = "At most 120 characters";
  if (!PHONE_RE.test(v.customerPhone.trim()) || v.customerPhone.replace(/\D/g, "").length < 7) e.customerPhone = "Enter a valid phone number (digits, optional +)";
  if (v.customerEmail.trim() && (!EMAIL_RE.test(v.customerEmail.trim()) || v.customerEmail.trim().length > 200)) e.customerEmail = "Enter a valid e-mail address";
  if (v.shippingAddress.trim().length < 5) e.shippingAddress = "Enter the full delivery address (at least 5 characters)";
  else if (v.shippingAddress.trim().length > 500) e.shippingAddress = "At most 500 characters";
  for (const k of ["division", "district", "area", "postcode", "landmark"] as const) {
    if (v[k].trim().length > 100) e[k] = "At most 100 characters";
  }

  // items
  if (v.lines.length === 0) e.lines = "Add at least one item";
  else if (v.lines.length > MAX_LINES) e.lines = `An order can have at most ${MAX_LINES} items`;
  else {
    const seen = new Set<string>();
    v.lines.forEach((l, i) => {
      const id = l.productVariationId || `sku:${l.sku.trim().toLowerCase()}`;
      if (!l.productVariationId && !l.sku.trim()) e[`line.${i}.sku`] = "Choose a product or enter its SKU";
      else if (seen.has(id)) e[`line.${i}.sku`] = "This product is already in the list: combine the quantities";
      seen.add(id);
      if (!Number.isInteger(l.quantity) || l.quantity < 1 || l.quantity > MAX_QTY) e[`line.${i}.quantity`] = `Whole number from 1 to ${MAX_QTY}`;
      if (!website && !isMoney(l.unitPrice)) e[`line.${i}.unitPrice`] = "Enter the unit price (0 or more, max 2 decimals)";
      else if (website && l.priceEdited && !isMoney(l.unitPrice)) e[`line.${i}.unitPrice`] = "Enter a valid price (0 or more, max 2 decimals)";
    });
  }

  // money
  const moneyField = (k: "discountAmount" | "deliveryCharge" | "platformFee", label: string) => {
    const val = v[k];
    if (val !== null && !isMoney(val)) e[k] = `${label} must be 0 or more, with at most 2 decimals`;
  };
  moneyField("discountAmount", "Discount");
  moneyField("deliveryCharge", "Delivery charge");
  moneyField("platformFee", "Platform fee");
  if (!e.lines && !e.discountAmount && v.discountAmount !== null && v.lines.every((l) => l.unitPrice !== null)) {
    if (toCents(v.discountAmount) > computeFormTotals(v).subtotal * 100) e.discountAmount = "The discount cannot be more than the items total";
  }
  if (v.paymentMethod.trim().length > 40) e.paymentMethod = "At most 40 characters";
  if (v.externalStatus.trim().length > 60) e.externalStatus = "At most 60 characters";
  if (v.externalPaymentStatus.trim().length > 60) e.externalPaymentStatus = "At most 60 characters";

  if (ctx.mode === "create" && website) {
    if (v.initialPaymentStatus === "PARTIALLY_PAID") {
      if (!isMoney(v.paymentAmount) || (v.paymentAmount as number) <= 0) e.paymentAmount = "Enter the amount received";
    }
    if (v.orderNumberMode === "MANUAL" && !v.manualOrderNumber.trim()) e.manualOrderNumber = "Enter the order number";
  }
  if (ctx.mode === "edit" && ctx.converting && !v.confirmConvertToWebsite) {
    e.confirmConvertToWebsite = "Tick the box to confirm the conversion";
  }
  return e;
}

// -------------------------------------------------------------------------------------------------- request bodies
const opt = (x: string) => (x.trim() === "" ? undefined : x.trim());
const snapshot = (v: OrderFormValues) => {
  const o: Record<string, string> = {};
  for (const k of ["division", "district", "area", "postcode", "landmark"] as const) if (v[k].trim()) o[k] = v[k].trim();
  return o;
};

const lineBody = (l: FormLine, kind: FormKind) => ({
  ...(l.productVariationId ? { productVariationId: l.productVariationId } : { sku: l.sku.trim() }),
  ...(kind === "WEBSITE" && l.productId ? { productId: l.productId } : {}),
  quantity: l.quantity,
  // website: a price is sent only when the user typed one (otherwise the server keeps / quotes it); third-party: always
  ...(kind === "THIRD_PARTY" ? { unitPrice: l.unitPrice as number } : l.priceEdited && l.unitPrice !== null ? { unitPrice: l.unitPrice } : {}),
});

/** POST /orders/manage body. */
export function buildCreateBody(v: OrderFormValues): Record<string, unknown> {
  const kind: FormKind = v.sourcePlatform === WEBSITE_PLATFORM ? "WEBSITE" : "THIRD_PARTY";
  const snap = snapshot(v);
  const base: Record<string, unknown> = {
    sourcePlatform: v.sourcePlatform,
    customerName: v.customerName.trim(),
    customerPhone: v.customerPhone.trim(),
    ...(opt(v.customerEmail) ? { customerEmail: v.customerEmail.trim() } : {}),
    shippingAddress: v.shippingAddress.trim(),
    ...(Object.keys(snap).length ? { shippingAddressSnapshot: snap } : {}),
    items: v.lines.map((l) => lineBody(l, kind)),
  };
  if (kind === "THIRD_PARTY") {
    const name = v.sourceName.replace(/\s+/g, " ").trim();
    return {
      ...base,
      ...(name ? { sourceName: name } : {}),
      ...(opt(v.sourceUrl) ? { sourceUrl: v.sourceUrl.trim() } : {}),
      ...(opt(v.externalOrderId) ? { externalOrderId: v.externalOrderId.trim() } : {}),
      ...(opt(v.paymentMethod) ? { paymentMethod: v.paymentMethod.trim() } : {}),
      ...(opt(v.externalStatus) ? { externalStatus: v.externalStatus.trim() } : {}),
      ...(opt(v.externalPaymentStatus) ? { externalPaymentStatus: v.externalPaymentStatus.trim() } : {}),
      discountAmount: v.discountAmount ?? 0,
      deliveryCharge: v.deliveryCharge ?? 0,
      platformFee: v.platformFee ?? 0,
    };
  }
  return {
    ...base,
    ...(opt(v.deliveryZoneId) ? { deliveryZoneId: v.deliveryZoneId } : {}),
    ...(opt(v.couponCode) ? { couponCode: v.couponCode.trim() } : {}),
    ...(opt(v.customerId) ? { customerId: v.customerId } : {}),
    initialStatus: v.initialStatus,
    initialPaymentStatus: v.initialPaymentStatus,
    ...(v.initialPaymentStatus === "PARTIALLY_PAID" && v.paymentAmount !== null ? { paymentAmount: v.paymentAmount } : {}),
    orderNumberMode: v.orderNumberMode,
    ...(v.orderNumberMode === "MANUAL" ? { manualOrderNumber: v.manualOrderNumber.trim() } : {}),
    ...(v.adjustPricing
      ? {
          ...(v.discountAmount !== null ? { discountAmount: v.discountAmount } : {}),
          ...(v.deliveryCharge !== null ? { deliveryCharge: v.deliveryCharge } : {}),
          ...(v.platformFee !== null ? { platformFee: v.platformFee } : {}),
        }
      : {}),
  };
}

/**
 * PATCH /orders/manage/:id body. Every field the form shows is sent; the SERVER compares with the order and acts only on what
 * really changed (so an address fix never needs the pricing permission). Order status and payment status are never part of it.
 */
export function buildEditBody(v: OrderFormValues, ctx: { kind: FormKind; platformLocked: boolean; expectedUpdatedAt?: string; original: OrderFormValues }): Record<string, unknown> {
  const body: Record<string, unknown> = {
    customerName: v.customerName.trim(),
    customerPhone: v.customerPhone.trim(),
    ...(opt(v.customerEmail) ? { customerEmail: v.customerEmail.trim() } : {}),
    shippingAddress: v.shippingAddress.trim(),
    shippingAddressSnapshot: snapshot(v),
    items: v.lines.map((l) => lineBody(l, ctx.kind)),
    discountAmount: v.discountAmount ?? 0,
    deliveryCharge: v.deliveryCharge ?? 0,
    platformFee: v.platformFee ?? 0,
    ...(opt(v.paymentMethod) ? { paymentMethod: v.paymentMethod.trim() } : {}),
    ...(ctx.expectedUpdatedAt ? { expectedUpdatedAt: ctx.expectedUpdatedAt } : {}),
  };
  if (ctx.kind === "THIRD_PARTY") {
    if (opt(v.sourceUrl)) body.sourceUrl = v.sourceUrl.trim();
    if (opt(v.paymentMethod)) body.paymentMethod = v.paymentMethod.trim();
    if (opt(v.externalStatus)) body.externalStatus = v.externalStatus.trim();
    if (opt(v.externalPaymentStatus)) body.externalPaymentStatus = v.externalPaymentStatus.trim();
    // the platform is only sent when the user actually changed it (and it is not locked)
    const o = ctx.original;
    const name = v.sourceName.replace(/\s+/g, " ").trim();
    if (!ctx.platformLocked && (v.sourcePlatform !== o.sourcePlatform || name.toLowerCase() !== o.sourceName.trim().toLowerCase())) {
      body.sourcePlatform = v.sourcePlatform;
      if (v.sourcePlatform !== WEBSITE_PLATFORM && name) body.sourceName = name;
      if (v.sourcePlatform === WEBSITE_PLATFORM) body.confirmConvertToWebsite = v.confirmConvertToWebsite === true;
    }
  } else if (v.deliveryZoneId.trim()) {
    body.deliveryZoneId = v.deliveryZoneId.trim();
  }
  return body;
}

/** One readable line per server problem, with the form field it belongs to when that can be told. */
export function fieldOfServerProblem(message: string): string | null {
  const m = message.toLowerCase();
  if (m.includes("customername")) return "customerName";
  if (m.includes("customerphone")) return "customerPhone";
  if (m.includes("customeremail")) return "customerEmail";
  if (m.includes("shippingaddress")) return "shippingAddress";
  if (m.includes("platform name") || m.includes("sourcename")) return "sourceName";
  if (m.includes("sourceurl") || m.includes("platform link")) return "sourceUrl";
  if (m.includes("discount")) return "discountAmount";
  if (m.includes("delivery charge") || m.includes("deliverycharge")) return "deliveryCharge";
  if (m.includes("platform fee") || m.includes("platformfee")) return "platformFee";
  if (m.includes("sku")) return "lines";
  return null;
}

// ------------------------------------------------------------------------------------------------------ edit limits
export interface EditState {
  kind: FormKind;
  status: string;
  paymentStatus: string;
  hasInvoice: boolean;
  paymentCount: number;
  deleted?: boolean;
  /** 00G: the BACKEND reported editUnlocked=true (Super Admin override window). Never set from the status alone. */
  overrideUnlocked?: boolean;
}

const THIRD_PARTY_ITEM_STATUSES = ["PENDING", "CONFIRMED", "PROCESSING", "READY_TO_SHIP"];

/**
 * null = the items and amounts of this order can still be edited, otherwise the reason in plain words. Mirrors the server's
 * rules (website: PENDING only, stock is held; third-party: before shipping) - the server re-checks on every save.
 */
export function itemsEditBlocker(o: EditState): string | null {
  if (o.deleted) return "This order is deleted. Restore it from All Orders to edit it.";
  // 00G: inside the Super Admin override window (server-confirmed, PROCESSING only) the status rule and the invoice rule are
  // lifted; the payment rule below is NEVER lifted.
  const viaOverride = o.overrideUnlocked === true && o.status === "PROCESSING";
  if (!viaOverride) {
    if (o.kind === "WEBSITE") {
      if (o.status !== "PENDING") return `Items and amounts of a website order can only be changed while it is Pending (this order is ${o.status.toLowerCase().replace(/_/g, " ")}), because stock is already reserved for it. Customer and address details can still be edited.`;
    } else if (!THIRD_PARTY_ITEM_STATUSES.includes(o.status)) {
      return `Items and amounts can only be corrected before the order is shipped (this order is ${o.status.toLowerCase().replace(/_/g, " ")}). Customer and address details can still be edited.`;
    }
    if (o.hasInvoice) return "An invoice has already been issued, so items and amounts can no longer be changed. Customer and address details can still be edited.";
  }
  if (o.paymentStatus !== "UNPAID" || (o.kind === "THIRD_PARTY" && o.paymentCount > 0) || (o.kind === "WEBSITE" && o.paymentCount > 1)) {
    return "A payment is already recorded, so items and amounts can no longer be changed. Customer and address details can still be edited.";
  }
  return null;
}
