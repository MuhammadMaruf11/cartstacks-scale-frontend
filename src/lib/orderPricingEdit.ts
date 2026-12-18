// Pricing-edit payload builder for the order item editor (Phase 11CC UI). PURE (no React) so it can be unit-tested.
//
// The server accepts price overrides ONLY from users holding `orders.edit_pricing` (anyone else who sends them gets a
// 403) and treats an omitted field as "recompute as before". So this builder:
//   - without the permission: sends ids + quantities only, exactly like before, whatever the form holds;
//   - with the permission: adds a unitPrice only for a line whose price the admin really changed, and
//     discountAmount / deliveryCharge / deliveryZoneId only when they differ from what the order has now.
// Money is rounded to 2 decimals (the server rejects more).

export interface EditLine {
  productId: string;
  productVariationId?: string;
  quantity: number;
  /** Price the line is sold at now (existing lines only). */
  originalUnitPrice?: number;
  /** Price typed by the admin; undefined = untouched. */
  unitPrice?: number;
}

export interface EditOrderState {
  discountAmount?: number;
  deliveryCharge?: number;
  deliveryZoneId?: string | null;
}

export interface ItemsEditBody {
  items: { productId: string; productVariationId?: string; quantity: number; unitPrice?: number }[];
  dryRun?: boolean;
  discountAmount?: number;
  deliveryCharge?: number;
  deliveryZoneId?: string;
}

const money = (n: number) => Math.round(n * 100) / 100;
const isNum = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

export function buildItemsEditBody(args: {
  lines: EditLine[];
  canEditPricing: boolean;
  original: EditOrderState;
  edited: EditOrderState;
  dryRun?: boolean;
}): ItemsEditBody {
  const { lines, canEditPricing, original, edited, dryRun } = args;
  const body: ItemsEditBody = {
    items: lines.map((l) => {
      const item: ItemsEditBody["items"][number] = {
        productId: l.productId,
        productVariationId: l.productVariationId,
        quantity: l.quantity,
      };
      if (canEditPricing && isNum(l.unitPrice) && l.unitPrice >= 0) {
        const changed = !isNum(l.originalUnitPrice) || money(l.unitPrice) !== money(l.originalUnitPrice);
        if (changed) item.unitPrice = money(l.unitPrice);
      }
      return item;
    }),
  };
  if (dryRun) body.dryRun = true;
  if (!canEditPricing) return body;
  if (isNum(edited.discountAmount) && edited.discountAmount >= 0 && money(edited.discountAmount) !== money(original.discountAmount ?? 0)) {
    body.discountAmount = money(edited.discountAmount);
  }
  if (isNum(edited.deliveryCharge) && edited.deliveryCharge >= 0 && money(edited.deliveryCharge) !== money(original.deliveryCharge ?? 0)) {
    body.deliveryCharge = money(edited.deliveryCharge);
  }
  if (edited.deliveryZoneId && edited.deliveryZoneId !== (original.deliveryZoneId ?? null)) {
    body.deliveryZoneId = edited.deliveryZoneId;
  }
  return body;
}

/** True when the body carries any price override (used to label the review step). */
export function hasPricingOverride(body: ItemsEditBody): boolean {
  return (
    body.discountAmount !== undefined ||
    body.deliveryCharge !== undefined ||
    body.deliveryZoneId !== undefined ||
    body.items.some((i) => i.unitPrice !== undefined)
  );
}
