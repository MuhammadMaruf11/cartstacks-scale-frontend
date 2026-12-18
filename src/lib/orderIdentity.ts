// Unified order identity — Phase 11EE. PURE (no React / no imports) so it can be unit-tested with plain node.
// Mirrors the backend's resolveOrderIdentity(): the API sends `identity` on every order, and this derives the same
// four facts from the legacy columns when a response (older cache, a different endpoint) does not carry it.

export interface OrderIdentityView {
  platformName: string;
  platformOrderId: string;
  orderNumber: string;
  externalOrderNumber: string | null;
  kind: "WEBSITE" | "THIRD_PARTY";
  /** true when the platform id was derived from legacy columns instead of being stored on the order */
  derived: boolean;
}

export interface CourierView {
  courierName: string | null;
  consignmentId: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  courierStatus: string | null;
}

type OrderLike = {
  identity?: Partial<OrderIdentityView> | null;
  courier?: Partial<CourierView> | null;
  orderNumber?: string | null;
  externalOrderNumber?: string | null;
  importSource?: string | null;
  sourceName?: string | null;
  externalOrderId?: string | null;
  platformOrderId?: string | null;
  creationChannel?: string | null;
  courierName?: string | null;
  courierConsignmentId?: string | null;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
  courierStatus?: string | null;
};

export function identityOf(o: OrderLike): OrderIdentityView {
  const s = o.identity;
  if (s && s.platformName && s.orderNumber !== undefined) {
    return {
      platformName: s.platformName,
      platformOrderId: s.platformOrderId ?? "",
      orderNumber: s.orderNumber ?? "",
      externalOrderNumber: s.externalOrderNumber ?? null,
      kind: s.kind === "THIRD_PARTY" ? "THIRD_PARTY" : "WEBSITE",
      derived: s.derived !== false,
    };
  }
  const orderNumber = o.orderNumber ?? "";
  const thirdParty = !!o.importSource || o.creationChannel === "CSV_IMPORT" || o.creationChannel === "THIRD_PARTY";
  if (!thirdParty) {
    return { platformName: "CartStacks Scale", platformOrderId: orderNumber, orderNumber, externalOrderNumber: o.externalOrderNumber ?? null, kind: "WEBSITE", derived: true };
  }
  return {
    platformName: (o.importSource || o.sourceName || "Unknown platform").trim(),
    platformOrderId: o.platformOrderId || o.externalOrderId || orderNumber,
    orderNumber,
    externalOrderNumber: o.externalOrderNumber ?? null,
    kind: "THIRD_PARTY",
    derived: !o.platformOrderId,
  };
}

export function courierOf(o: OrderLike): CourierView {
  const c = o.courier;
  return {
    courierName: c?.courierName ?? o.courierName ?? null,
    consignmentId: c?.consignmentId ?? o.courierConsignmentId ?? null,
    trackingNumber: c?.trackingNumber ?? o.trackingNumber ?? null,
    trackingUrl: c?.trackingUrl ?? o.trackingUrl ?? null,
    courierStatus: c?.courierStatus ?? o.courierStatus ?? null,
  };
}

export function hasCourierData(o: OrderLike): boolean {
  const c = courierOf(o);
  return Object.values(c).some((v) => !!v);
}

/** Only http(s) tracking links are ever rendered as links. */
export function safeTrackingUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}
