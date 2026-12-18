// PHASE 11EI — pure helpers for the order audit trail (no React). Mirrors the server's event shape.

export interface AuditChange { field: string; category?: string; from: unknown; to: unknown }
export interface AuditEvent {
  id: string;
  type: string;
  fromStatus?: string | null;
  toStatus?: string | null;
  fromPaymentStatus?: string | null;
  toPaymentStatus?: string | null;
  actorType?: string;
  actor?: { id: string; name?: string | null } | null;
  actorId?: string | null;
  channel?: string | null;
  note?: string | null;
  metadata?: Record<string, any> | null;
  createdAt: string;
}

const TYPE_LABEL: Record<string, string> = {
  CREATED: "Order created",
  IMPORTED: "Order imported",
  STATUS_CHANGED: "Status changed",
  PAYMENT_STATUS_CHANGED: "Payment status changed",
  PAYMENT_RECORDED: "Payment recorded",
  FAILED_DELIVERY_RECEIPT_CHANGED: "Failed-delivery receipt changed",
  ITEMS_EDITED: "Items / pricing edited",
  DETAILS_EDITED: "Details edited",
  STOCK_ADJUSTED: "Stock adjusted",
  NOTE_ADDED: "Note added",
  DELETED: "Order deleted",
  RESTORED: "Order restored",
  OFFLOADED: "Order offloaded",
  OFFLOAD_RESTORED: "Order restored from offload package",
  LEGACY_AUDIT: "Legacy order history",
};
export const eventLabel = (type: string) => TYPE_LABEL[type] ?? type;

const VIA_LABEL: Record<string, string> = {
  ADMIN_UI: "Admin", BULK_ACTION: "Bulk action", BULK_CSV: "Bulk CSV", IMPORT: "Import", OFFLOAD: "Offloading", SYSTEM: "System",
};
const CHANNEL_LABEL: Record<string, string> = { WEBSITE: "Website", ADMIN: "Admin (manual)", THIRD_PARTY: "Third-party", CSV_IMPORT: "CSV import" };

/** "Website · Bulk action" — where the order came from and how this change was made. */
export function sourceLabel(ev: Pick<AuditEvent, "channel" | "metadata">): string {
  const parts: string[] = [];
  if (ev.channel) parts.push(CHANNEL_LABEL[ev.channel] ?? ev.channel);
  const via = ev.metadata?.source?.via;
  if (typeof via === "string") parts.push(VIA_LABEL[via] ?? via);
  return parts.join(" · ");
}

export function actorLabel(ev: Pick<AuditEvent, "actor" | "actorType" | "actorId">): string {
  if (ev.actor?.name) return ev.actor.name;
  if (ev.actorType === "CUSTOMER") return "Customer";
  if (ev.actorType === "IMPORT") return "Import";
  if (ev.actorType === "LEGACY") return "Legacy actor";
  if (ev.actorType === "SYSTEM" || !ev.actorId) return "System";
  return "Staff (removed user)";
}

const show = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : typeof v === "number" ? String(v) : String(v));
const FIELD_LABEL: Record<string, string> = {
  customerName: "Customer name", customerPhone: "Phone", customerEmail: "Email", shippingAddress: "Address",
  subtotal: "Subtotal", discountAmount: "Discount", deliveryCharge: "Delivery charge", platformFee: "Platform fee", total: "Total",
  sourcePlatform: "Platform", sourceUrl: "Source URL", externalStatus: "Platform status", externalPaymentStatus: "Platform payment", paymentMethodSnapshot: "Payment method",
};
export const fieldLabel = (f: string) => FIELD_LABEL[f] ?? f;

/** Old → new lines. Empty when the caller lacks `orders.audit` (the server then omits the detail). */
export function changeLines(ev: AuditEvent): string[] {
  const md = ev.metadata ?? {};
  const out: string[] = [];
  if (typeof md.legacyAction === "string") out.push(`Action: ${md.legacyAction}`);
  for (const [side, value] of [["Before", md.legacyBefore], ["After", md.legacyAfter]] as const) {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      const summary = Object.entries(value).map(([key, item]) => `${fieldLabel(key)} ${show(item)}`).join(", ");
      if (summary) out.push(`${side}: ${summary}`);
    }
  }
  if (ev.fromStatus || ev.toStatus) if (ev.fromStatus !== ev.toStatus) out.push(`Status: ${show(ev.fromStatus)} → ${show(ev.toStatus)}`);
  if (ev.fromPaymentStatus || ev.toPaymentStatus) if (ev.fromPaymentStatus !== ev.toPaymentStatus) out.push(`Payment: ${show(ev.fromPaymentStatus)} → ${show(ev.toPaymentStatus)}`);
  for (const c of (md.fieldChanges ?? []) as AuditChange[]) out.push(`${fieldLabel(c.field)}: ${show(c.from)} → ${show(c.to)}`);
  const tb = md.totals?.before, ta = md.totals?.after;
  if (tb && ta) for (const k of Object.keys(ta)) if (Number(tb[k] ?? 0) !== Number(ta[k] ?? 0)) out.push(`${fieldLabel(k)}: ${show(tb[k])} → ${show(ta[k])}`);
  for (const p of (md.priceChanges ?? []) as Array<{ variationId: string; from: number; to: number }>) out.push(`Unit price: ${show(p.from)} → ${show(p.to)}`);
  for (const l of (md.changes ?? []) as Array<{ kind: string; from: number; to: number; name?: string | null }>) {
    if (l && typeof l.kind === "string") out.push(`${l.name ?? "Item"}: ${l.kind === "ADDED" ? "added" : l.kind === "REMOVED" ? "removed" : "qty"} ${l.from} → ${l.to}`);
  }
  return out;
}

/** True when the event carries old/new detail the server withheld (viewer lacks orders.audit). */
export const detailWithheld = (ev: AuditEvent) => ev.metadata?.detailRedacted === true;
