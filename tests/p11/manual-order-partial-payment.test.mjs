import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildCreateBody, validateOrderForm, emptyForm } from "../../src/lib/orderForm.ts";

// 11EK: the manual-order wizard was merged into the unified Create Order form (OrderForm). Same rules, new home.
const form = readFileSync("src/app/admin/sales/_components/OrderForm/OrderForm.tsx", "utf8");
const service = readFileSync("src/services/ordersService.ts", "utf8");
const web = () => ({
  ...emptyForm(), sourcePlatform: "BIKUBUY", customerName: "Rahim", customerPhone: "01712345678", shippingAddress: "House 1, Dhaka",
  lines: [{ key: "k", productId: "p", productVariationId: "v", sku: "S", name: "N", quantity: 1, unitPrice: 100, priceEdited: false }],
});

test("manual order asks for the actual received amount for PARTIALLY_PAID, and refuses to save without it", () => {
  assert.match(form, /Amount received/);
  assert.match(form, /paymentAmount/);
  const e = validateOrderForm({ ...web(), initialPaymentStatus: "PARTIALLY_PAID", paymentAmount: null }, { mode: "create", target: "WEBSITE" });
  assert.match(e.paymentAmount, /amount received/i);
});

test("manual order payload sends paymentAmount only for a quantified partial payment", () => {
  assert.equal("paymentAmount" in buildCreateBody({ ...web(), initialPaymentStatus: "PARTIALLY_PAID", paymentAmount: 250 }), true);
  assert.equal("paymentAmount" in buildCreateBody({ ...web(), initialPaymentStatus: "PAID", paymentAmount: 250 }), false);
  assert.equal("paymentAmount" in buildCreateBody({ ...web(), initialPaymentStatus: "UNPAID" }), false);
  assert.match(service, /paymentAmount\?: number/);
});

test("the new form never claims the amount is unrecorded and never sends an order status or a payment status of an existing order", () => {
  assert.doesNotMatch(form, /amount received is not captured here/);
  const b = buildCreateBody({ ...web(), initialPaymentStatus: "PARTIALLY_PAID", paymentAmount: 250 });
  assert.equal("status" in b || "paymentStatus" in b, false);
});
