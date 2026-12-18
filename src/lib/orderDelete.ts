// Order delete helpers — Phase 11CC-D UI, rules widened in 11EG. PURE (no React) so it can be unit-tested.
//
// This only decides what is SHOWN. The backend (orderDeleteBlocker, used by OrdersService.remove AND the bulk delete) re-checks
// every rule and is the authority:
//   - WEBSITE order: CANCELLED only (a PENDING one still holds reserved stock and is refused),
//   - THIRD-PARTY (imported) order: CANCELLED, or PENDING with no payment recorded (it never moved Bikubuy stock),
//   - the order must be live (not already soft-deleted).
// A third-party order is only SOFT-deleted: its (platform, platform order id) identity stays reserved and Restore brings it back.
// A hidden button is never a security control; orders.delete is enforced on the route.

/** Matches DeleteOrderDto: the optional reason is capped at 500 characters. */
export const DELETE_REASON_MAX = 500;

export interface DeletableOrderLike {
  status?: string | null;
  paymentStatus?: string | null;
  importSource?: string | null;
  creationChannel?: string | null;
  deletedAt?: string | null;
}

/** Mirrors the backend's isStockNeutralOrder(): `importSource`, or a CSV_IMPORT / THIRD_PARTY creation channel. */
export function isImportedOrder(o: DeletableOrderLike | null | undefined): boolean {
  if (!o) return false;
  return !!o.importSource || o.creationChannel === "CSV_IMPORT" || o.creationChannel === "THIRD_PARTY";
}

/** Delete is offered only to users holding orders.delete, for a live order that passes the same rule as the server. */
export function canDeleteOrder(o: DeletableOrderLike | null | undefined, hasDeletePermission: boolean): boolean {
  return deleteBlockedReason(o, hasDeletePermission) === null;
}

/** null = deletable. Otherwise why not (used for tooltips and bulk pre-checks). Mirrors orderDeleteBlocker on the server. */
export function deleteBlockedReason(o: DeletableOrderLike | null | undefined, hasDeletePermission: boolean): string | null {
  if (!o) return "Order not found";
  if (!hasDeletePermission) return "You do not have permission to delete orders";
  if (o.deletedAt) return "Order is already deleted";
  if (isImportedOrder(o)) {
    if (o.status === "CANCELLED") return null;
    if (o.status === "PENDING") return o.paymentStatus === "UNPAID" ? null : "A payment is recorded; cancel the order first";
    return "A third-party order can only be deleted while Pending (unpaid) or Cancelled";
  }
  if (o.status === "PENDING") return "A pending order holds reserved stock; cancel it first";
  return o.status === "CANCELLED" ? null : "Only cancelled orders can be deleted";
}

/** The optional reason as the API expects it: trimmed, capped, and `undefined` when blank (so no body is sent). */
export function cleanDeleteReason(raw: string | null | undefined): string | undefined {
  const t = (raw ?? "").trim();
  return t ? t.slice(0, DELETE_REASON_MAX) : undefined;
}
