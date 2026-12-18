export interface OrderItemPricingBreakdown {
  originalPrice: number;
  finalPrice: number;
  productDiscount: number;
  offerDiscount: number;
  offerLabel: string | null;
}

const amount = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
};

/** Uses only order-time snapshots; current product and campaign data is deliberately ignored. */
export function orderItemPricingBreakdown(item: Record<string, unknown>): OrderItemPricingBreakdown | null {
  const originalPrice = amount(item.listPriceSnapshot);
  const finalPrice = amount(item.unitPrice);
  if (originalPrice === null || finalPrice === null || originalPrice <= finalPrice) return null;

  const promotionType =
    item.promotionTypeSnapshot ?? (item.campaignId ? "campaign" : null);
  const promotionBase = amount(item.promotionBasePriceSnapshot) ?? originalPrice;
  const totalDiscount = amount(item.discountAmountSnapshot) ?? Math.max(0, originalPrice - finalPrice);
  const productDiscount = Math.max(0, Math.min(totalDiscount, originalPrice - promotionBase));
  const offerDiscount = Math.max(0, Math.min(totalDiscount - productDiscount, promotionBase - finalPrice));

  let offerLabel: string | null = null;
  if (promotionType === "flash_sale") {
    offerLabel = `Flash Sale${typeof item.promotionNameSnapshot === "string" && item.promotionNameSnapshot ? `: ${item.promotionNameSnapshot}` : ""}`;
  } else if (promotionType === "campaign") {
    const name = item.promotionNameSnapshot ?? item.campaignNameSnapshot;
    offerLabel = `Campaign${typeof name === "string" && name ? `: ${name}` : ""}`;
  } else if (promotionType === "product_discount") {
    offerLabel = "Product discount";
  } else if (totalDiscount > 0) {
    offerLabel = "Discount (offer type not recorded at order time)";
  }

  return { originalPrice, finalPrice, productDiscount, offerDiscount, offerLabel };
}
