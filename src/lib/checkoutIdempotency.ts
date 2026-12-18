/**
 * Checkout idempotency + outcome handling (pure, dependency-free so it is unit-testable with plain Node).
 *
 * One checkout ATTEMPT = one idempotency key. The key is persisted (sessionStorage) together with a fingerprint of what is
 * being ordered, and re-sent unchanged on every retry of that attempt — automatic retries, a second click, even a page
 * reload. The server stores the key on the order in the same transaction, so a retry returns the ORIGINAL order and never
 * creates or deducts stock twice. The key is cleared only when the order is confirmed or the attempt definitively failed
 * before anything was committed.
 */
export const CHECKOUT_KEY_STORAGE = "checkout-idempotency";
const MAX_AGE_MS = 30 * 60 * 1000;

export interface KeyStorage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export function checkoutFingerprint(p: {
  items: { productId?: string; productVariationId?: string; quantity: number }[];
  phone: string;
  deliveryZoneId?: string;
  couponCode?: string | null;
}): string {
  const items = p.items
    .map((i) => `${i.productId ?? ""}:${i.productVariationId ?? ""}:${i.quantity}`)
    .sort()
    .join("|");
  return [p.phone.trim(), p.deliveryZoneId ?? "", p.couponCode ?? "", items].join("#");
}

export function newCheckoutKey(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  // very old browsers: 128 random bits from Math.random is acceptable for a retry token (server also matches phone + cart)
  return Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 10).padEnd(8, "0")).join("");
}

export function getOrCreateCheckoutKey(
  storage: KeyStorage | null,
  fingerprint: string,
  now = Date.now(),
  gen: () => string = newCheckoutKey,
): string {
  try {
    const raw = storage?.getItem(CHECKOUT_KEY_STORAGE);
    if (raw) {
      const s = JSON.parse(raw) as { key?: string; fingerprint?: string; at?: number };
      if (s.key && s.fingerprint === fingerprint && typeof s.at === "number" && now - s.at < MAX_AGE_MS) return s.key;
    }
  } catch {
    /* corrupt entry: fall through and make a new key */
  }
  const key = gen();
  try {
    storage?.setItem(CHECKOUT_KEY_STORAGE, JSON.stringify({ key, fingerprint, at: now }));
  } catch {
    /* storage unavailable: the key still protects automatic retries within this submit */
  }
  return key;
}

export function clearCheckoutKey(storage: KeyStorage | null): void {
  try {
    storage?.removeItem(CHECKOUT_KEY_STORAGE);
  } catch {
    /* ignore */
  }
}

/**
 * definitive = the server answered and the order was NOT created (validation, stock, coupon, key misuse…): keep cart + form,
 *              show the message, the customer fixes it and retries.
 * ambiguous  = no response / timeout / 5xx / "in progress": the order MAY have committed. Keep cart + form AND the key, and
 *              retry the SAME request — the server returns the existing order instead of duplicating it.
 */
export function classifyCheckoutError(err: unknown): "definitive" | "ambiguous" {
  const e = err as { response?: { status?: number; data?: { code?: string } }; code?: string };
  const status = e?.response?.status;
  if (!status) return "ambiguous"; // network drop, CORS, timeout, aborted
  if (status >= 500 || status === 408 || status === 429) return "ambiguous";
  if (status === 409 && e.response?.data?.code === "ORDER_IN_PROGRESS") return "ambiguous";
  return "definitive";
}

/** The confirmed order from a create response (`{success,data:order}` or a bare order); null if it has no order number. */
export function extractConfirmedOrder(res: unknown): { id?: string; orderNumber: string; [k: string]: unknown } | null {
  const r = res as { data?: unknown } | null;
  const o = (r && typeof r === "object" && "data" in r && r.data && typeof r.data === "object" ? r.data : res) as
    | { orderNumber?: unknown }
    | null;
  return o && typeof o.orderNumber === "string" && o.orderNumber ? (o as { orderNumber: string }) : null;
}

export type CheckoutResult<T> =
  | { status: "confirmed"; value: T; attempts: number }
  | { status: "failed"; error: unknown; attempts: number }
  | { status: "unconfirmed"; error: unknown; attempts: number };

/** Runs `submit` (always with the same key) and automatically retries ONLY ambiguous failures. */
export async function submitWithRecovery<T>(
  submit: () => Promise<T>,
  opts: { retries?: number; delayMs?: number; sleep?: (ms: number) => Promise<void> } = {},
): Promise<CheckoutResult<T>> {
  const retries = opts.retries ?? 2;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  let lastError: unknown;
  for (let attempt = 1; attempt <= retries + 1; attempt++) {
    try {
      return { status: "confirmed", value: await submit(), attempts: attempt };
    } catch (err) {
      lastError = err;
      if (classifyCheckoutError(err) === "definitive") return { status: "failed", error: err, attempts: attempt };
      if (attempt <= retries) await sleep((opts.delayMs ?? 1500) * attempt);
    }
  }
  return { status: "unconfirmed", error: lastError, attempts: retries + 1 };
}
