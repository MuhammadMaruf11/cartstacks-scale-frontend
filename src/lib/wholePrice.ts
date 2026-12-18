// Mini Phase 07 - Integer-only Product & Variation prices (frontend). PURE: no React, no imports - unit-tested with plain node.
// Mirrors the backend rule (the backend is the authority): a price is a WHOLE, NON-NEGATIVE, FINITE number. Anything else is
// REJECTED with a message - never rounded or truncated.

export const MAX_WHOLE_PRICE = 9_999_999_999;

export type WholePriceResult = { ok: true; value: number } | { ok: false; reason: string };

export function checkWholePrice(raw: unknown): WholePriceResult {
  let n: number;
  if (typeof raw === "number") n = raw;
  else if (typeof raw === "string") {
    const t = raw.trim();
    if (t === "") return { ok: false, reason: "is required" };
    // MINI PHASE 00D: a leading "+" is malformed (mirrors the backend); "-5" still matches so it reads "cannot be negative".
    if (!/^-?\d+$/.test(t)) return { ok: false, reason: /^-?\d*\.\d+$/.test(t) ? "must be a whole number (no decimals)" : "must be a whole number" };
    n = Number(t);
  } else return { ok: false, reason: "must be a whole number" };
  if (Number.isNaN(n)) return { ok: false, reason: "must be a whole number" };
  if (!Number.isFinite(n)) return { ok: false, reason: "must be a finite whole number" };
  if (!Number.isInteger(n)) return { ok: false, reason: "must be a whole number (no decimals)" };
  if (n < 0) return { ok: false, reason: "cannot be negative" };
  if (n > MAX_WHOLE_PRICE) return { ok: false, reason: `cannot exceed ${MAX_WHOLE_PRICE}` };
  return { ok: true, value: n };
}

export const isWholePrice = (raw: unknown) => checkWholePrice(raw).ok;

import { calcAutoFinalPrice, checkPercent } from "./priceCalc";

const blank = (v: unknown) => v === undefined || v === null || v === "";

/** Float noise only (e.g. 4499.999999999999): within 1e-7 of a whole number. A real fraction (449.5) stays a fraction. */
const snap = (n: number) => (Math.abs(n - Math.round(n)) < 1e-7 ? Math.round(n) : n);

export interface PricedVariation {
  price?: number | string | null;
  purchasePrice?: number | string | null;
  salePrice?: number | string | null;
  discountType?: "NONE" | "FLAT" | "PERCENTAGE" | string | null;
  discountValue?: number | string | null;
}

/**
 * Automatic final price after the variation's discount (MINI PHASE 00B): the percentage keeps its decimals, the calculated
 * discount AMOUNT is Math.round-ed once, so the result is always whole. Mirrors the backend (lib/priceCalc).
 */
export function calcSalePrice(v: PricedVariation): number {
  return calcAutoFinalPrice(v).autoFinalPrice;
}

/** Messages for every price field of ONE variation that is not a whole number (empty = fine). `label` e.g. "Variation 2". */
export function variationPriceIssues(v: PricedVariation, label = "Variation"): string[] {
  const out: string[] = [];
  const check = (name: string, raw: unknown, required: boolean) => {
    if (blank(raw)) {
      if (required) out.push(`${label}: ${name} is required`);
      return;
    }
    const r = checkWholePrice(raw);
    if (!r.ok) out.push(`${label}: ${name} ${r.reason}`);
  };
  check("Sell price", v.price, true);
  check("Purchase price", v.purchasePrice, false);
  check("Sale price", v.salePrice, false);
  if (v.discountType === "PERCENTAGE" && !blank(v.discountValue)) {
    const p = checkPercent(v.discountValue);
    if (!p.ok) out.push(`${label}: discount percentage ${p.reason}`);
  }
  return out;
}

export function allVariationPriceIssues(variations: PricedVariation[] | null | undefined): string[] {
  return (variations ?? []).flatMap((v, i) => variationPriceIssues(v, `Variation ${i + 1}`));
}

export type BulkPriceChange = {
  price?: { mode: "set" | "percent" | "amount"; value: number };
  purchasePrice?: number;
};

/**
 * Result of a bulk price change on one row WITHOUT rounding: `price` is the raw result, so the caller can see whether it is a
 * whole number. (Replaces the old behaviour of silently rounding to 2 decimals.)
 */
export function bulkPriceResult(base: number, change: NonNullable<BulkPriceChange["price"]>): number {
  const raw = change.mode === "set" ? change.value : change.mode === "percent" ? base * (1 + change.value / 100) : base + change.value;
  return Math.max(0, snap(raw));
}

/** Rows (1-based) whose price / purchase price / resulting sale price would not be a whole number after a bulk change. */
export function bulkChangeIssues(
  rows: Array<PricedVariation & { __index?: number }>,
  change: BulkPriceChange & { discount?: { type: string; value: number } },
): string[] {
  const out: string[] = [];
  if (change.purchasePrice !== undefined) {
    const r = checkWholePrice(change.purchasePrice);
    if (!r.ok) return [`Purchase price ${r.reason}`];
  }
  rows.forEach((row, i) => {
    const label = `Variation ${(row.__index ?? i) + 1}`;
    let price = Number(row.price) || 0;
    if (change.price) {
      price = bulkPriceResult(price, change.price);
      const r = checkWholePrice(price);
      if (!r.ok) out.push(`${label}: new price ${price} ${r.reason}`);
    }
    const dType = change.discount ? change.discount.type : row.discountType;
    const dValue = change.discount ? (change.discount.type === "NONE" ? 0 : change.discount.value) : row.discountValue;
    if ((change.price || change.discount) && dType === "PERCENTAGE") {
      const p = checkPercent(dValue);
      if (!p.ok) out.push(`${label}: discount percentage ${p.reason}`);
    }
  });
  return out;
}

/** Keys that cannot be part of a whole price: blocking them at the keyboard is UX only (the checks above are the rule). */
export const BLOCKED_PRICE_KEYS = [".", ",", "e", "E", "-", "+"];
export const isBlockedPriceKey = (key: string) => BLOCKED_PRICE_KEYS.includes(key);
/** A pasted text is only accepted when it is digits only. */
export const isPasteableWholePrice = (text: string) => /^\d+$/.test(text.trim());
