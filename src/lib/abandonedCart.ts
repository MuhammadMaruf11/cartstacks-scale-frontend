// Pure helpers for abandoned-cart recovery (no React, no network) so they can be unit-tested.

export const RECOVERY_TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

/**
 * The e-mail link carries the token in the URL FRAGMENT (`/cart/recover#t=...`): a fragment is never sent to a server,
 * so it cannot end up in access logs, proxies or the Referer header. Returns null for anything that is not a token.
 */
export function tokenFromHash(hash: string | null | undefined): string | null {
  if (!hash) return null;
  const m = /^#?t=([^&]*)/.exec(hash);
  if (!m) return null;
  const v = decodeURIComponent(m[1]);
  return RECOVERY_TOKEN_RE.test(v) ? v : null;
}

export interface SyncLine {
  productId: string;
  productVariationId?: string;
  quantity: number;
}

/** The cart lines worth mirroring to the server: real product ids only, sane quantities, merged, at most 50. */
export function buildSyncItems(
  items: ReadonlyArray<{ productId?: string; productVariationId?: string; quantity: number }>,
): SyncLine[] {
  const merged = new Map<string, SyncLine>();
  for (const i of items) {
    if (!i.productId || !Number.isInteger(i.quantity) || i.quantity < 1) continue;
    const key = `${i.productId}|${i.productVariationId ?? ""}`;
    const prev = merged.get(key);
    const quantity = Math.min(999, (prev?.quantity ?? 0) + i.quantity);
    merged.set(key, { productId: i.productId, ...(i.productVariationId ? { productVariationId: i.productVariationId } : {}), quantity });
  }
  return [...merged.values()].slice(0, 50);
}

/**
 * Decides when the browser cart may be mirrored to the server. A signature is only remembered FOR THE CUSTOMER it was
 * sent for: when the signed-in customer changes, nothing is known about the new customer's server cart, so the first
 * sync is always sent, even if the local cart happens to look identical to the previous account's. Nothing is sent
 * before the persisted cart has been loaded (an empty, not-yet-hydrated store must never wipe a real server cart), and
 * a late response for a previous customer is ignored.
 */
export function createSyncGate() {
  let owner: string | null = null;
  let sig: string | null = null;
  return {
    shouldSend(customerId: string | null | undefined, signature: string, hydrated: boolean): boolean {
      if (!customerId || !hydrated) return false;
      if (owner !== customerId) { owner = customerId; sig = null; }
      return signature !== sig;
    },
    markSent(customerId: string, signature: string) {
      if (owner === customerId) sig = signature;
    },
    reset() { owner = null; sig = null; },
  };
}

/** A failed redeem call is worth a "try again" button only when the failure was not the server's definite answer. */
export function isRetryableRedeemError(e: unknown): boolean {
  const status = (e as { response?: { status?: number } } | null)?.response?.status;
  return status === undefined || status === 429 || status >= 500;
}

/** Order-independent fingerprint, so an unchanged cart is never re-sent. */
export function syncSignature(lines: ReadonlyArray<SyncLine>): string {
  return lines.map((l) => `${l.productId}|${l.productVariationId ?? ""}|${l.quantity}`).sort().join(";");
}

export interface RecoveredLine {
  productId: string;
  productVariationId: string | null;
  name: string;
  available: boolean;
  reason?: string;
  quantity: number;
  adjusted?: boolean;
  image?: string | null;
  sku?: string | null;
  weight?: number | null;
  unitPrice?: number | null;
  availableStock?: number | null;
  variant?: string;
}

/** Splits the server's revalidated lines into what can be put back in the cart and what cannot. */
export function splitRecoveredLines(lines: ReadonlyArray<RecoveredLine>) {
  const restorable = lines.filter((l) => l.available && l.quantity > 0 && l.unitPrice != null);
  const unavailable = lines.filter((l) => !restorable.includes(l));
  return { restorable, unavailable, adjusted: restorable.filter((l) => l.adjusted) };
}

/** A recovered line in the shape the storefront cart store expects. Price is the CURRENT one the server just returned. */
export function recoveredLineToCartItem(l: RecoveredLine) {
  return {
    sku: l.sku || l.productVariationId || l.productId,
    name: l.name,
    price: l.unitPrice ?? 0,
    image: l.image ?? "",
    variant: l.variant ?? "",
    productId: l.productId,
    ...(l.productVariationId ? { productVariationId: l.productVariationId } : {}),
    ...(l.weight != null ? { weight: l.weight } : {}),
    ...(l.availableStock != null ? { availableStock: l.availableStock } : {}),
  };
}

/** Label for an e-mail row: a failed send whose delivery cannot be confirmed is shown as such, never as a plain failure. */
export function emailStatusLabel(status: string, outcomeUnknown?: boolean | null): string {
  if (status === "FAILED" && outcomeUnknown) return "Outcome unknown";
  return EMAIL_STATUS_LABEL[status] ?? status;
}

export const RECOVERY_STATUS_LABEL: Record<string, string> = {
  ABANDONED: "Abandoned",
  RECOVERED: "Recovered",
  DISABLED: "Recovery disabled",
  CLOSED: "Closed",
};

export const EMAIL_STATUS_LABEL: Record<string, string> = {
  PENDING: "Queued",
  SENDING: "Sending",
  SENT: "Sent",
  FAILED: "Failed",
  CANCELLED: "Not sent",
};

const REASON_LABEL: Record<string, string> = {
  cart_changed: "Customer changed the cart",
  order_placed: "Customer placed an order",
  no_valid_items: "No items left that can be bought",
  already_recovered: "Already recovered",
  opted_out: "Customer opted out",
  no_marketing_consent: "No marketing consent",
  no_valid_email: "No valid e-mail address",
  limit_reached: "E-mail limit reached",
  customer_inactive: "Customer account inactive",
  recovery_disabled: "Recovery switched off",
  recovery_not_active: "Recovery no longer active",
  recovery_closed: "Recovery closed",
  disabled_by_admin: "Disabled by an admin",
  unsubscribe_not_configured: "Unsubscribe link not configured",
  internal_error: "Internal error (will retry)",
  lease_expired_before_send: "Interrupted before sending; queued again",
};

/** Human text for a stored reason code; unknown text is shown as-is (it is already secret-free). */
export const reasonLabel = (r?: string | null) => (r ? REASON_LABEL[r] ?? r : "");

/**
 * Which admin actions to offer for a row: display only, the server enforces the same rules and permissions.
 * An e-mail whose delivery outcome is UNKNOWN has no retry and blocks "send now": it may already have been delivered.
 */
export function rowActions(
  r: { status: string; emailsSent: number; latestEmailStatus?: string | null; latestEmailOutcomeUnknown?: boolean | null },
  o: { canSend: boolean; canManage: boolean; maxEmails: number },
) {
  const active = r.status === "ABANDONED";
  const inFlight = r.latestEmailStatus === "PENDING" || r.latestEmailStatus === "SENDING";
  const unknown = r.latestEmailStatus === "FAILED" && r.latestEmailOutcomeUnknown === true;
  return {
    send: o.canSend && active && !inFlight && !unknown && r.emailsSent < o.maxEmails,
    retry: o.canManage && active && r.latestEmailStatus === "FAILED" && !unknown,
    disable: o.canManage && active,
  };
}

/** Retry button for one e-mail in the history drawer. Never offered for an unknown outcome. */
export function canRetryEmail(e: { status: string; outcomeUnknown?: boolean | null }, recoveryStatus: string, canManage: boolean): boolean {
  return canManage && recoveryStatus === "ABANDONED" && e.status === "FAILED" && e.outcomeUnknown !== true;
}
