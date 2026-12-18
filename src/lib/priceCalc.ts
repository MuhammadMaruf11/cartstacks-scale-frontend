// MINI PHASE 00B - frontend mirror of be/src/common/utils/price-calc.util.ts. PURE (no React): unit-tested with plain node.
// The backend is the authority and recomputes everything; this only previews the same numbers.
//   A. a PERCENTAGE keeps its decimals (2.88 stays 2.88)   B. a calculated AMOUNT is a whole number (Math.round, once)

export const PERCENT_MAX_DECIMALS = 2;

export type PercentResult = { ok: true; value: number } | { ok: false; reason: string };

export function checkPercent(raw: unknown): PercentResult {
  let n: number;
  if (typeof raw === "number") n = raw;
  else if (typeof raw === "string") {
    const t = raw.trim();
    if (t === "") return { ok: false, reason: "is required" };
    if (!/^\d+(\.\d+)?$/.test(t)) return { ok: false, reason: "must be a valid percentage" };
    if (((t.split(".")[1] ?? "").replace(/0+$/, "")).length > PERCENT_MAX_DECIMALS) return { ok: false, reason: `can have at most ${PERCENT_MAX_DECIMALS} decimal places` };
    n = Number(t);
  } else return { ok: false, reason: "must be a valid percentage" };
  if (!Number.isFinite(n)) return { ok: false, reason: "must be a valid percentage" };
  if (n < 0) return { ok: false, reason: "cannot be negative" };
  if (n > 100) return { ok: false, reason: "cannot exceed 100" };
  if (Math.abs(n * 100 - Math.round(n * 100)) > 1e-7) return { ok: false, reason: `can have at most ${PERCENT_MAX_DECIMALS} decimal places` };
  return { ok: true, value: n };
}

/** THE rounding rule for a calculated currency amount (never used on a percentage). */
export function roundAmount(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(Number(value.toPrecision(15)));
}

export const percentAmount = (base: number, percent: number): number =>
  Number.isFinite(base) && Number.isFinite(percent) ? roundAmount((base * percent) / 100) : 0;

export function applyPercentDiscount(base: number, percent: number) {
  const b = Number.isFinite(base) && base > 0 ? base : 0;
  const discountAmount = Math.min(percentAmount(b, percent), roundAmount(b));
  return { percent, discountAmount, finalAmount: Math.max(0, roundAmount(b) - discountAmount) };
}

export function flatDiscountAmount(base: number, flat: number): number {
  const b = Number.isFinite(base) && base > 0 ? roundAmount(base) : 0;
  const a = Number.isFinite(flat) && flat > 0 ? roundAmount(flat) : 0;
  return Math.min(a, b);
}

export function discountOnSubtotal(subtotal: number, type: string | null | undefined, value: number): number {
  if (type === "PERCENTAGE") return applyPercentDiscount(subtotal, value).discountAmount;
  if (type === "FLAT") return flatDiscountAmount(subtotal, value);
  return 0;
}

export function percentFee(productPrice: number, percent: number): number {
  if (!Number.isFinite(productPrice) || productPrice <= 0 || !Number.isFinite(percent) || percent <= 0) return 0;
  return percentAmount(productPrice, percent);
}

export interface VariationPriceInput {
  price?: number | string | null;
  discountType?: string | null;
  discountValue?: number | string | null;
}

/** The ORIGINAL (automatic) calculation: discount amount + final price. Never considers a manual override. */
export function calcAutoFinalPrice(v: VariationPriceInput): { discountAmount: number; autoFinalPrice: number } {
  const price = Number(v.price) || 0;
  const value = Number(v.discountValue) || 0;
  if (price <= 0) return { discountAmount: 0, autoFinalPrice: 0 };
  if (v.discountType === "PERCENTAGE") {
    const d = applyPercentDiscount(price, value);
    return { discountAmount: d.discountAmount, autoFinalPrice: d.finalAmount };
  }
  if (v.discountType === "FLAT") {
    const discountAmount = flatDiscountAmount(price, value);
    return { discountAmount, autoFinalPrice: roundAmount(price) - discountAmount };
  }
  return { discountAmount: 0, autoFinalPrice: roundAmount(price) };
}

/** A stored sale price that differs from price + discount was set by hand (no flag is stored; no migration). */
export function storedFinalPriceIsOverride(v: VariationPriceInput & { salePrice?: number | string | null }): boolean {
  if (v.salePrice === null || v.salePrice === undefined || v.salePrice === "") return false;
  const sale = Number(v.salePrice);
  return Number.isFinite(sale) && sale !== calcAutoFinalPrice(v).autoFinalPrice;
}

/** Whole, non-negative final price; anything else is rejected (never rounded). */
export function checkFinalPrice(raw: unknown): { ok: true; value: number } | { ok: false; reason: string } {
  if (raw === null || raw === undefined || (typeof raw === "string" && raw.trim() === "")) return { ok: false, reason: "is required" };
  const n = typeof raw === "string" ? (/^\d+$/.test(raw.trim()) ? Number(raw.trim()) : NaN) : typeof raw === "number" ? raw : NaN;
  if (!Number.isFinite(n)) return { ok: false, reason: "must be a whole number" };
  if (!Number.isInteger(n)) return { ok: false, reason: "must be a whole number (no decimals)" };
  if (n < 0) return { ok: false, reason: "cannot be negative" };
  if (n > 9_999_999_999) return { ok: false, reason: "is too large" };
  return { ok: true, value: n };
}
