// Pure helpers for incomplete-checkout recovery (Phase 10B). No React, no network, so they can be unit-tested.
// Recovery-link / restore helpers are shared with Phase 10A (lib/abandonedCart.ts) and re-exported here, not duplicated.
export {
  tokenFromHash, isRetryableRedeemError, splitRecoveredLines, recoveredLineToCartItem, syncSignature, buildSyncItems,
  type RecoveredLine, type SyncLine,
} from "./abandonedCart";
import { buildSyncItems, syncSignature, type SyncLine } from "./abandonedCart";

export const CHECKOUT_STAGES = ["STARTED", "CONTACT", "SHIPPING", "PAYMENT", "PLACING"] as const;
export type CheckoutStage = (typeof CHECKOUT_STAGES)[number];
export const stageRank = (s: string): number => CHECKOUT_STAGES.indexOf(s as CheckoutStage);

export const STAGE_LABEL: Record<string, string> = {
  STARTED: "Started checkout",
  CONTACT: "Entered contact details",
  SHIPPING: "Chose delivery area",
  PAYMENT: "Reached payment",
  PLACING: "Placing order",
};

export const STATE_LABEL: Record<string, string> = {
  IN_PROGRESS: "In progress",
  ELIGIBLE: "Eligible",
  NO_EMAIL: "No e-mail to contact",
  QUEUED: "Queued",
  SENT: "E-mail sent",
  FAILED: "Failed",
  COMPLETED: "Completed",
  EXPIRED: "Expired",
  CLOSED: "Closed",
  DISABLED: "Recovery disabled",
  RECOVERED: "Recovered",
};

export const EMAIL_STATUS_LABEL: Record<string, string> = {
  PENDING: "Queued",
  SENDING: "Sending",
  SENT: "Sent",
  FAILED: "Failed",
  CANCELLED: "Not sent",
};

/** A failed send whose delivery cannot be confirmed is shown as such, never as a plain failure. */
export function emailStatusLabel(status: string, outcomeUnknown?: boolean | null): string {
  if (status === "FAILED" && outcomeUnknown) return "Outcome unknown";
  return EMAIL_STATUS_LABEL[status] ?? status;
}

const REASON_LABEL: Record<string, string> = {
  order_placed: "Customer placed an order",
  already_completed: "Order already placed",
  expired: "Checkout expired",
  superseded: "Replaced by a newer checkout",
  checkout_active: "Customer is still in checkout",
  cooldown: "Recipient was e-mailed recently",
  no_valid_items: "No items left that can be bought",
  opted_out: "Customer opted out",
  no_marketing_consent: "No marketing consent",
  no_valid_email: "No valid e-mail address",
  limit_reached: "E-mail limit reached",
  customer_inactive: "Customer account inactive",
  recovery_disabled: "Recovery switched off",
  recovery_not_active: "Recovery no longer active",
  disabled_by_admin: "Disabled by an admin",
  unsubscribe_not_configured: "Unsubscribe link not configured",
  internal_error: "Internal error (will retry)",
  lease_expired_before_send: "Interrupted before sending; queued again",
};

/** Human text for a stored reason code; unknown text is shown as-is (it is already secret-free). */
export const reasonLabel = (r?: string | null) => (r ? REASON_LABEL[r] ?? r : "");

export interface RowFacts {
  status: string;
  emailsSent: number;
  latestEmailStatus?: string | null;
  latestEmailOutcomeUnknown?: boolean | null;
}

/**
 * Which admin actions to offer for a row. Display only: the server enforces the same rules and permissions.
 * An e-mail whose delivery outcome is UNKNOWN has no retry and BLOCKS "send now": it may already have been delivered.
 */
export function rowActions(r: RowFacts, o: { canSend: boolean; canManage: boolean; maxEmails: number }) {
  const active = r.status === "ACTIVE";
  const inFlight = r.latestEmailStatus === "PENDING" || r.latestEmailStatus === "SENDING";
  const unknown = r.latestEmailStatus === "FAILED" && r.latestEmailOutcomeUnknown === true;
  return {
    send: o.canSend && active && !inFlight && !unknown && r.emailsSent < o.maxEmails,
    retry: o.canManage && active && r.latestEmailStatus === "FAILED" && !unknown,
    disable: o.canManage && active,
    unknownWarning: active && unknown,
  };
}

/** Retry button for one e-mail in the history drawer. Never offered for an unknown outcome. */
export function canRetryEmail(e: { status: string; outcomeUnknown?: boolean | null }, checkoutStatus: string, canManage: boolean): boolean {
  return canManage && checkoutStatus === "ACTIVE" && e.status === "FAILED" && e.outcomeUnknown !== true;
}

// ------------------------------------------------------------------ storefront tracking

/**
 * Tracking is allowed only with analytics consent (the first-party analytics rules), only for a real, non-empty cart and a
 * valid attempt key, and never once an order was confirmed for this checkout.
 */
export function shouldTrack(o: { consent: boolean; orderConfirmed: boolean; hasKey: boolean; itemCount: number; hasChannel: boolean }): boolean {
  return o.consent && !o.orderConfirmed && o.hasKey && o.itemCount > 0 && o.hasChannel;
}

/** A checkout is worth tracking only when it can be recovered: a signed-in customer, or a guest who typed a valid e-mail. */
export function hasRecoveryChannel(isLoggedIn: boolean, email?: string | null): boolean {
  return isLoggedIn || !!validEmail(email);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const validEmail = (v?: string | null): string | undefined => {
  const t = (v ?? "").trim();
  return t.length <= 254 && EMAIL_RE.test(t) ? t : undefined;
};

/** The stage the form has reached. It only describes what the customer has done; the server keeps it forward-only. */
export function stageFor(f: { email?: string | null; phone?: string | null; deliveryZoneId?: string | null; paymentMethod?: string | null; placing?: boolean }): CheckoutStage {
  if (f.placing) return "PLACING";
  if (f.paymentMethod && f.deliveryZoneId) return "PAYMENT";
  if (f.deliveryZoneId) return "SHIPPING";
  if (validEmail(f.email) || (f.phone ?? "").trim()) return "CONTACT";
  return "STARTED";
}

export interface TrackPayload {
  attemptKey: string;
  stage: CheckoutStage;
  items: SyncLine[];
  contactEmail?: string;
  contactPhone?: string;
  deliveryZoneId?: string;
  couponCode?: string;
}

/** The body sent to the server: product ids and quantities only (no prices, no card or payment data, no address). */
export function buildTrackPayload(o: {
  attemptKey: string;
  items: ReadonlyArray<{ productId?: string; productVariationId?: string; quantity: number }>;
  email?: string | null;
  phone?: string | null;
  deliveryZoneId?: string | null;
  couponCode?: string | null;
  paymentMethod?: string | null;
  placing?: boolean;
}): TrackPayload | null {
  const items = buildSyncItems(o.items);
  if (!items.length || !/^[A-Za-z0-9_-]{16,100}$/.test(o.attemptKey)) return null;
  const email = validEmail(o.email);
  const phone = (o.phone ?? "").trim();
  return {
    attemptKey: o.attemptKey,
    stage: stageFor({ email, phone, deliveryZoneId: o.deliveryZoneId, paymentMethod: o.paymentMethod, placing: o.placing }),
    items,
    ...(email ? { contactEmail: email } : {}),
    ...(email && phone ? { contactPhone: phone.slice(0, 30) } : {}),
    ...(o.deliveryZoneId ? { deliveryZoneId: o.deliveryZoneId } : {}),
    ...(o.couponCode ? { couponCode: o.couponCode.trim().slice(0, 64) } : {}),
  };
}

/** Fingerprint of everything that matters to the server, so an unchanged checkout is not re-sent (only heartbeats are). */
export function trackSignature(p: TrackPayload): string {
  return [p.attemptKey, p.stage, syncSignature(p.items), p.contactEmail ?? "", p.contactPhone ?? "", p.deliveryZoneId ?? "", p.couponCode ?? ""].join("#");
}

/** A tracker that sends changes at most once per `debounceMs` and an unchanged checkout at most once per `heartbeatMs`. */
export function createTrackGate(debounceMs = 1500, heartbeatMs = 5 * 60_000) {
  let lastSig: string | null = null;
  let lastAt = 0;
  let stopped = false;
  return {
    debounceMs,
    shouldSend(sig: string, now = Date.now()): boolean {
      if (stopped) return false;
      return sig !== lastSig || now - lastAt >= heartbeatMs;
    },
    markSent(sig: string, now = Date.now()) { lastSig = sig; lastAt = now; },
    /** after a confirmed order, or when the server says the attempt is finished: never send again for this checkout */
    stop() { stopped = true; },
    get isStopped() { return stopped; },
    reset() { lastSig = null; lastAt = 0; stopped = false; },
  };
}
