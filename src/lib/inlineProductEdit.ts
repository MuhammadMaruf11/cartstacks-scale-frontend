/* eslint-disable @typescript-eslint/no-explicit-any */
// Mini Phase 10 - Product List inline Price & Stock editing (frontend). PURE: no React, no network - unit-tested with plain node.
// The BACKEND is the authority (permissions, whole-number rules, stale detection, stock ledger, idempotency). Everything here only
// mirrors those rules so a bad value is explained BEFORE a request is sent, and turns server answers into messages and cache updates.
import { checkWholePrice } from "@/lib/wholePrice";

export type InlineKind = "price" | "stock";

/** Same keys the server requires (ALL of them). While permissions are still loading hasAll returns false -> no controls. */
export const INLINE_PERMISSIONS: Record<InlineKind, string[]> = {
  price: ["products.view", "products.manage_price"],
  stock: ["products.view", "products.manage_stock", "inventory.adjust"],
};
export const canInlineEdit = (kind: InlineKind, hasAll: (keys: string[]) => boolean): boolean => hasAll(INLINE_PERMISSIONS[kind]);

/** Inventory.quantity is a 32-bit Int. */
export const MAX_WHOLE_QUANTITY = 2_147_483_647;

export type ValueCheck = { ok: true; value: number } | { ok: false; message: string };

/** Stock: a whole number >= 0, typed as digits only. "1.5", "-1", "1e3", "abc", "" are explained, never rounded or coerced. */
export function checkWholeQuantity(raw: unknown): ValueCheck {
  let n: number;
  if (typeof raw === "number") n = raw;
  else if (typeof raw === "string") {
    const t = raw.trim();
    if (t === "") return { ok: false, message: "Enter a stock quantity." };
    if (/^[+-]?\d*\.\d+$/.test(t)) return { ok: false, message: "Stock must be a whole number (no decimals)." };
    if (/^-\d+$/.test(t)) return { ok: false, message: "Stock cannot be negative." };
    if (!/^\d+$/.test(t)) return { ok: false, message: "Stock must be a whole number." };
    n = Number(t);
  } else return { ok: false, message: "Stock must be a whole number." };
  if (Number.isNaN(n)) return { ok: false, message: "Stock must be a whole number." };
  if (!Number.isFinite(n)) return { ok: false, message: "Stock must be a finite whole number." };
  if (!Number.isInteger(n)) return { ok: false, message: "Stock must be a whole number (no decimals)." };
  if (n < 0) return { ok: false, message: "Stock cannot be negative." };
  if (n > MAX_WHOLE_QUANTITY) return { ok: false, message: `Stock cannot exceed ${MAX_WHOLE_QUANTITY.toLocaleString("en-US")}.` };
  return { ok: true, value: n };
}

/** Price: MP07 rule (shared with the product form) - whole, non-negative, finite. Never rounded. */
export function checkInlinePrice(raw: unknown): ValueCheck {
  const r = checkWholePrice(raw);
  if (r.ok) return { ok: true, value: r.value };
  const reason = r.reason === "is required" ? "Enter a price." : `Price ${r.reason}.`;
  return { ok: false, message: reason };
}

export const validateInlineValue = (kind: InlineKind, raw: unknown): ValueCheck => (kind === "price" ? checkInlinePrice(raw) : checkWholeQuantity(raw));

/** One id per save click (reused verbatim when the SAME save is retried) - the server stores it so a retry never writes a 2nd stock movement. */
export function makeRequestId(): string {
  const c: any = (globalThis as any).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`.padEnd(8, "0");
}

export type SaveFailureKind = "stale" | "validation" | "forbidden" | "not_found" | "conflict" | "network" | "other";
export interface SaveFailure {
  kind: SaveFailureKind;
  message: string;
  /** stale only: the authoritative current figure and the authoritative product row (when the server sent it). */
  current?: number;
  product?: any;
}

function body(err: any): Record<string, any> | undefined {
  const data = err?.response?.data;
  if (!data || typeof data !== "object") return undefined;
  const inner = data.message;
  if (inner && typeof inner === "object" && !Array.isArray(inner)) return { ...data, ...inner };
  return data;
}

/** Server / network error -> what the person should see and what the editor should do next. */
export function classifySaveError(err: any): SaveFailure {
  const status: number | undefined = err?.response?.status;
  const b = body(err);
  const msg = (fallback: string) => {
    let m: unknown = b?.message;
    if (Array.isArray(m)) m = m.join(", ");
    return typeof m === "string" && m && !/^[A-Z][A-Z0-9_]{2,}(:|$)/.test(m) ? m : fallback;
  };
  if (!status) {
    return { kind: "network", message: "Could not reach the server, so this change is not confirmed. Check your connection and press Save again - retrying is safe and will not apply it twice." };
  }
  if (status === 409 && (b?.code === "STALE_PRICE" || b?.code === "STALE_STOCK")) {
    return { kind: "stale", message: msg("This value was changed by someone else. The latest value is now shown."), current: typeof b?.current === "number" ? b.current : undefined, product: b?.product ?? undefined };
  }
  if (status === 409) return { kind: "conflict", message: msg("This save was already processed. Press Save again to retry.") };
  if (status === 400) return { kind: "validation", message: msg("The server rejected this value.") };
  if (status === 401 || status === 403) return { kind: "forbidden", message: "You don't have permission to change this." };
  if (status === 404) return { kind: "not_found", message: "This product or variation no longer exists. Refresh the list." };
  return { kind: "other", message: msg("Could not save. Please try again.") };
}

/**
 * Replaces ONE product row inside a cached Product List response with the authoritative row the server returned. Pure and
 * shape-tolerant (the same ["products", ...] cache prefix also holds detail queries): anything that does not hold that product is
 * returned UNCHANGED (same reference). Search, filters, sorting, pagination and selection live outside this data and are untouched.
 */
export function replaceProductRow<T>(cache: T, product: { id?: string } | null | undefined): T {
  if (!product?.id) return cache;
  const outer: any = cache;
  const inner = outer?.data;
  if (!inner || typeof inner !== "object") return cache;
  for (const key of ["products", "data"]) {
    const rows = inner[key];
    if (Array.isArray(rows) && rows.some((r: any) => r?.id === product.id)) {
      return { ...outer, data: { ...inner, [key]: rows.map((r: any) => (r?.id === product.id ? { ...r, ...product } : r)) } };
    }
  }
  return cache;
}

export const variationStockOf = (v: any): number => Number(v?.stock ?? v?.inventory?.quantity ?? 0) || 0;
export const variationPriceOf = (v: any): number | null => {
  const n = Number(v?.price);
  return v?.price === null || v?.price === undefined || v?.price === "" || Number.isNaN(n) ? null : n;
};
