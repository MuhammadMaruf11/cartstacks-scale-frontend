// MINI PHASE 14B - pure rules of the storefront product-event beacon (no React / DOM; unit-tested in tests/mp14b).
// Server side (MP14A) is authoritative and de-duplicates again; this guard only stops rerenders, double effects,
// repeated listeners and retries from sending the same event several times.

export type ProductEventType = "VIEW" | "CLICK" | "ADD_TO_CART";

export interface ProductEventInput {
  type: ProductEventType;
  productId: string;
  productVariationId?: string | null;
}

export interface ProductEventPayload {
  type: ProductEventType;
  productId: string;
  productVariationId?: string;
  sessionId: string;
}

// Same character rules as the backend DTO (TrackProductEventDto).
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const SESSION_RE = /^[A-Za-z0-9_-]{8,128}$/;

/** Client-side suppression windows (ms). Shorter than or equal to the server windows (VIEW 30 min, CLICK 10 s, ADD_TO_CART 3 s). */
export const CLIENT_WINDOW_MS: Record<ProductEventType, number> = {
  VIEW: 30 * 60_000,
  CLICK: 5_000,
  ADD_TO_CART: 1_000,
};

export function buildProductEvent(input: ProductEventInput, sessionId: string): ProductEventPayload | null {
  if (!input || !ID_RE.test(String(input.productId ?? ""))) return null;
  if (!SESSION_RE.test(String(sessionId ?? ""))) return null;
  if (input.type !== "VIEW" && input.type !== "CLICK" && input.type !== "ADD_TO_CART") return null;
  const v = input.productVariationId;
  if (v != null && v !== "" && !ID_RE.test(String(v))) return null;
  const payload: ProductEventPayload = { type: input.type, productId: input.productId, sessionId };
  // A page view / listing click is about the product, not a variation; only add-to-cart carries the chosen one.
  if (input.type === "ADD_TO_CART" && v) payload.productVariationId = String(v);
  return payload;
}

export function eventKey(p: ProductEventPayload): string {
  return `${p.type}|${p.sessionId}|${p.productId}|${p.productVariationId ?? ""}`;
}

/** In-memory guard: `shouldSend` is true at most once per key per window. Only call it when the event will really be sent. */
export function createProductEventGuard(now: () => number = Date.now) {
  const seen = new Map<string, number>();
  return {
    shouldSend(p: ProductEventPayload): boolean {
      const t = now();
      const k = eventKey(p);
      const last = seen.get(k);
      if (last !== undefined && t - last < CLIENT_WINDOW_MS[p.type]) return false;
      seen.set(k, t);
      if (seen.size > 500) {
        for (const [key, ts] of seen) {
          if (t - ts >= CLIENT_WINDOW_MS.VIEW) seen.delete(key);
        }
      }
      return true;
    },
    clear() {
      seen.clear();
    },
  };
}
