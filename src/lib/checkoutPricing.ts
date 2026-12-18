// MINI PHASE 11 - COD fee at checkout (replaces the Platform Fee).
//
// DISPLAY ONLY. The server (POST /v1/orders/quote -> the same pipeline that prices the placed order) is authoritative: the
// checkout shows the server's `codFee`, and the order request never carries any fee. This module holds the SAME rule as the
// backend (be/src/modules/orders/cod-fee.util.ts) so the summary can show a preview before a delivery area is chosen, and so
// tests can prove both sides agree.
//
// Basis: 1% of the PRODUCT PRICE = the merchandise subtotal (sum of effective unit price x quantity, i.e. after campaign /
// flash-sale pricing, BEFORE any coupon discount, excluding delivery and every fee). Rounded half-up to whole paisa.

import { percentFee } from "./priceCalc";

export const COD_FEE_PERCENT = 1;

export function computeCodFee(productPrice: number, percent: number = COD_FEE_PERCENT): number {
  // MINI PHASE 00B: the percentage keeps its decimals; the fee amount is a whole number (Math.round, once).
  return percentFee(productPrice, percent);
}

/** Whole takas without decimals, otherwise exactly two decimals (a COD fee of 4.5 shows as 4.50). */
export function formatTakaAmount(n: number): string {
  const v = Number(n);
  if (!Number.isFinite(v)) return "0";
  return Number.isInteger(v) ? String(v) : v.toFixed(2);
}

export interface CodFeeLineInput {
  /** server quote for the current cart / zone / coupon, or null before a delivery area is chosen */
  quote: { subtotal: number; codFee?: number; platformFee?: number } | null;
  /** locally known merchandise subtotal (used only while there is no quote) */
  localSubtotal: number;
}

/**
 * What the order summary shows on the COD Fee line.
 * - with a quote: the server's figure, unchanged ("quote" source)
 * - without one: the same 1% rule on the local subtotal, flagged as an estimate
 * Never adds a Platform Fee: that charge no longer exists at checkout.
 */
export function codFeeLine(input: CodFeeLineInput): { amount: number; source: "quote" | "estimate" } {
  if (input.quote) return { amount: Number(input.quote.codFee ?? 0), source: "quote" };
  return { amount: computeCodFee(input.localSubtotal), source: "estimate" };
}

// First / Last name -> the single customerName the API has always taken (the order payload is unchanged).
export function joinCustomerName(firstName: string | undefined, lastName: string | undefined): string {
  return [firstName, lastName].map((p) => (p ?? "").trim().replace(/\s+/g, " ")).filter(Boolean).join(" ");
}

/** Splits a saved single-field profile name for prefilling: first word -> first name, the rest -> last name. */
export function splitCustomerName(full: string | undefined | null): { firstName: string; lastName: string } {
  const t = (full ?? "").trim().replace(/\s+/g, " ");
  if (!t) return { firstName: "", lastName: "" };
  const i = t.indexOf(" ");
  return i === -1 ? { firstName: t, lastName: "" } : { firstName: t.slice(0, i), lastName: t.slice(i + 1) };
}

/** Label of an order's fee line: orders tagged COD say "COD Fee"; every other (historical) order keeps "Platform Fee". */
export function orderFeeLabel(feeKind: string | null | undefined): string {
  return feeKind === "COD" ? "COD Fee" : "Platform Fee";
}
