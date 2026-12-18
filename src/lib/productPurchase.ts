// MINI PHASE 06 - Product card purchase routing (Quick View vs direct Add to Cart).
//
// ONE rule, used by every product card (ProductsCard + Home LiveProductTile):
//   2+ variations   -> open the existing Quick View (the customer must choose the variation)
//   exactly 1       -> add it straight to the cart (simple product OR a single option: nothing to choose)
//   0 variations    -> not purchasable (the server rejects such an order: it needs a variation)
// "Valid variation" = a variation record that belongs to the product (the same thing the order API accepts). Stock is checked
// separately: a single variation that is out of stock is NOT added (and not routed to Quick View either).
//
// Nothing here prices or validates for real: the price/stock shown and added come from the SAME public product endpoint the Product
// Details page and Quick View use, the cart store caps quantity (addItem), and the order API re-validates variation, product,
// stock and price at checkout. This file only decides WHICH existing path a click takes and builds the same cart line Quick View builds.
import { buildAxes, variantLabel, type PublicAttributeValue } from "./variantSelection";

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface PurchasableVariation {
  id: string;
  sku?: string;
  price: number | string;
  salePrice?: number | string | null;
  effectivePrice?: number | string;
  image?: string | null;
  weight?: number | null;
  attributeValues?: PublicAttributeValue[] | null;
  inventory?: { quantity: number } | null;
}

export type PurchaseDecision =
  | { kind: "quick-view" }
  | { kind: "direct-add"; variation: PurchasableVariation }
  | { kind: "out-of-stock" }
  | { kind: "unavailable" };

export const stockOf = (v: { inventory?: { quantity: number } | null } | undefined | null): number =>
  Math.max(0, Number(v?.inventory?.quantity ?? 0) || 0);

/** The routing rule, applied to the authoritative variation list of the product. */
export function decidePurchase(variations: PurchasableVariation[] | null | undefined): PurchaseDecision {
  const list = (Array.isArray(variations) ? variations : []).filter((v) => v && typeof v.id === "string" && v.id);
  if (list.length === 0) return { kind: "unavailable" };
  if (list.length > 1) return { kind: "quick-view" };
  return stockOf(list[0]) > 0 ? { kind: "direct-add", variation: list[0] } : { kind: "out-of-stock" };
}

/** What a card can know BEFORE any request, from the list payload (variationCount / inStock). Unknown counts fall back to the server answer. */
export interface CardPurchaseHint {
  variationCount?: number;
  inStock?: boolean;
}
export interface CardPurchaseState {
  label: "Add to Cart" | "Select Options" | "Out of Stock" | "Unavailable";
  disabled: boolean;
  /** true = already known to need a choice: open Quick View immediately, no request first */
  opensQuickView: boolean;
}
export function cardPurchaseState(hint: CardPurchaseHint, hasProductId = true): CardPurchaseState {
  if (!hasProductId) return { label: "Unavailable", disabled: true, opensQuickView: false };
  const n = hint.variationCount;
  if (n === 0) return { label: "Unavailable", disabled: true, opensQuickView: false };
  if (hint.inStock === false) return { label: "Out of Stock", disabled: true, opensQuickView: false };
  if (typeof n === "number" && n > 1) return { label: "Select Options", disabled: false, opensQuickView: true };
  return { label: "Add to Cart", disabled: false, opensQuickView: false };
}

/** Same availability checks Quick View applies before it adds (out of stock / quantity above stock). */
export function checkAddable(variation: PurchasableVariation | undefined | null, quantity: number): { ok: true } | { ok: false; message: string } {
  if (!variation) return { ok: false, message: "This combination isn't available." };
  const stock = stockOf(variation);
  if (stock <= 0) return { ok: false, message: "This item is currently out of stock." };
  if (!Number.isInteger(quantity) || quantity < 1) return { ok: false, message: "Please choose a valid quantity." };
  if (quantity > stock) return { ok: false, message: "Selected quantity is not available right now." };
  return { ok: true };
}

/**
 * The cart line for a variation. Field-for-field what QuickViewModal / ProductRight build, in particular the same `sku` fallback and the
 * real `productVariationId`, so the same variation added from the card, Quick View or the details page is ONE cart line
 * (the cart store keys lines by productVariationId).
 */
export function buildCartItem(product: any, variation: PurchasableVariation, variantLabelText: string) {
  const price = Number(variation.effectivePrice ?? variation.salePrice ?? variation.price);
  return {
    sku: variation.sku || product.sku || product.id,
    productId: product.id,
    productVariationId: variation.id,
    name: product.name,
    price: Number.isFinite(price) ? price : 0,
    image: variation.image || product.thumbnail || product.gallery?.[0] || "",
    variant: variantLabelText,
    weight: variation.weight ?? undefined,
    availableStock: stockOf(variation),
  };
}

export type AddResult =
  | { status: "added"; addedQuantity: number; message: string }
  | { status: "capped"; addedQuantity: number; message: string }
  | { status: "maxed"; addedQuantity: 0; message: string }
  | { status: "rejected"; addedQuantity: 0; message: string };

/**
 * Validate, then add ONE variation through the cart store's addItem (injected, so this stays store-agnostic). The store merges with an
 * existing line of the same variation and caps against stock, which is what prevents duplicate lines and over-stock quantities.
 */
export function addVariationToCart(
  addItem: (item: any, quantity?: number) => { capped: boolean; addedQuantity: number; finalQuantity: number },
  product: any,
  variation: PurchasableVariation,
  quantity = 1,
  variantLabelText?: string,
): AddResult {
  const check = checkAddable(variation, quantity);
  if (!check.ok) return { status: "rejected", addedQuantity: 0, message: check.message };
  const label = variantLabelText ?? variantLabel(variation as any, buildAxes([variation as any]));
  const outcome = addItem(buildCartItem(product, variation, label), quantity);
  if (outcome.addedQuantity <= 0) {
    return { status: "maxed", addedQuantity: 0, message: "That variant is already at the maximum available quantity in your cart." };
  }
  const suffix = label !== "Default" ? ` (${label})` : "";
  return outcome.capped
    ? { status: "capped", addedQuantity: outcome.addedQuantity, message: `Added ${outcome.addedQuantity} × ${product.name}${suffix} to cart (capped at available stock).` }
    : { status: "added", addedQuantity: outcome.addedQuantity, message: `Added ${quantity} × ${product.name}${suffix} to cart!` };
}
