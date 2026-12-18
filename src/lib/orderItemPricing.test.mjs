import test from "node:test";
import assert from "node:assert/strict";
import { orderItemPricingBreakdown } from "./orderItemPricing.ts";

test("order detail shows persisted flash sale breakdown and ignores current product data", () => {
  assert.deepEqual(orderItemPricingBreakdown({
    listPriceSnapshot: "1000.00",
    promotionBasePriceSnapshot: "1000.00",
    promotionDiscountAmountSnapshot: "200.00",
    discountAmountSnapshot: "200.00",
    promotionTypeSnapshot: "flash_sale",
    promotionNameSnapshot: "Weekend sale",
    unitPrice: "800.00",
    currentProductPrice: 1500,
  }), {
    originalPrice: 1000,
    finalPrice: 800,
    productDiscount: 0,
    offerDiscount: 200,
    offerLabel: "Flash Sale: Weekend sale",
  });
});

test("campaign and product discounts preserve each persisted discount part", () => {
  assert.deepEqual(orderItemPricingBreakdown({
    listPriceSnapshot: 1000,
    promotionBasePriceSnapshot: 900,
    promotionDiscountAmountSnapshot: 100,
    discountAmountSnapshot: 200,
    promotionTypeSnapshot: "campaign",
    promotionNameSnapshot: "Campaign name",
    unitPrice: 800,
  }), {
    originalPrice: 1000,
    finalPrice: 800,
    productDiscount: 100,
    offerDiscount: 100,
    offerLabel: "Campaign: Campaign name",
  });
  assert.equal(orderItemPricingBreakdown({ listPriceSnapshot: 100, unitPrice: 100 }), null);
});
