// PHASE 11EK - platform rules as offered by the form + the order form's validation, totals and request bodies.
import test from "node:test";
import assert from "node:assert/strict";
import { createPlatformChoices, editPlatformChoices, conversionBlocker, isConversion, needsPlatformName } from "../../src/lib/orderPlatformRules.ts";
import { emptyForm, formFromOrder, computeFormTotals, validateOrderForm, buildCreateBody, buildEditBody, isMoney } from "../../src/lib/orderForm.ts";

const subj = (x = {}) => ({ kind: "THIRD_PARTY", status: "PENDING", paymentStatus: "UNPAID", hasInvoice: false, paymentCount: 0, sourcePlatform: "OTHER", ...x });
const line = (x = {}) => ({ key: "k1", productVariationId: "v1", productId: "p1", sku: "TS-RED-M", name: "T-shirt", quantity: 2, unitPrice: 450, priceEdited: false, ...x });
const valid = (x = {}) => ({
  ...emptyForm(), sourcePlatform: "OTHER", sourceName: "Daraz", customerName: "Rahim Uddin", customerPhone: "01712345678",
  shippingAddress: "House 12, Road 5, Dhaka", lines: [line()], ...x,
});

// ---- platform rules as offered
test("R1: a website order's platform field is locked to Website", () => {
  const c = editPlatformChoices(subj({ kind: "WEBSITE", sourcePlatform: "BIKUBUY" }));
  assert.equal(c.locked, true);
  assert.equal(c.options.length, 1);
  assert.match(c.hint, /always stays on the Website platform/);
});
test("R2: third-party platform is movable only while Pending / Confirmed", () => {
  for (const status of ["PENDING", "CONFIRMED"]) assert.equal(editPlatformChoices(subj({ status })).locked, false);
  for (const status of ["PROCESSING", "READY_TO_SHIP", "SHIPPED", "COMPLETED", "CANCELLED"]) {
    const c = editPlatformChoices(subj({ status }));
    assert.equal(c.locked, true, status);
    assert.match(c.hint, new RegExp(status));
  }
});
test("R3: Website is offered as a conversion only when it can work, with the reason otherwise", () => {
  const web = (c) => c.options.find((o) => o.value === "BIKUBUY");
  assert.equal(web(editPlatformChoices(subj())).disabled, false);
  assert.equal(web(editPlatformChoices(subj({ paymentStatus: "PAID" }))).disabled, true);
  assert.match(web(editPlatformChoices(subj({ paymentCount: 1 }))).reason, /payment/);
  assert.match(web(editPlatformChoices(subj({ hasInvoice: true }))).reason, /invoice/);
  assert.equal(conversionBlocker(subj({ kind: "WEBSITE" })), "This order is already a website order");
  assert.equal(isConversion(subj(), "BIKUBUY"), true);
  assert.equal(isConversion(subj(), "FACEBOOK"), false);
});
test("create offers Website and every third-party channel; only Other website / Other need a typed name", () => {
  const c = createPlatformChoices();
  assert.deepEqual(c.options.map((o) => o.value), ["BIKUBUY", "FACEBOOK", "INSTAGRAM", "WHATSAPP", "TIKTOK", "WEBSITE", "OTHER"]);
  assert.equal(needsPlatformName("OTHER"), true);
  assert.equal(needsPlatformName("FACEBOOK"), false);
});

// ---- totals
test("totals: exact cents, platform fee included", () => {
  const t = computeFormTotals({ lines: [line({ quantity: 2, unitPrice: 450 }), line({ key: "k2", quantity: 1, unitPrice: 199.99 })], discountAmount: 100, deliveryCharge: 60, platformFee: 20 });
  assert.deepEqual(t, { subtotal: 1099.99, discount: 100, delivery: 60, platformFee: 20, total: 1079.99 });
  assert.equal(computeFormTotals({ lines: [], discountAmount: null, deliveryCharge: null, platformFee: null }).total, 0);
  assert.equal(isMoney(10.005), false);
  assert.equal(isMoney(-1), false);
});

// ---- validation
test("a complete third-party form is valid; social channels default the platform name", () => {
  assert.deepEqual(validateOrderForm(valid(), { mode: "create", target: "THIRD_PARTY" }), {});
  assert.deepEqual(validateOrderForm(valid({ sourcePlatform: "FACEBOOK", sourceName: "" }), { mode: "create", target: "THIRD_PARTY" }), {});
});
test("missing / bad fields are each reported against their own field", () => {
  const e = validateOrderForm(valid({ sourcePlatform: "OTHER", sourceName: "", customerName: " ", customerPhone: "abc", customerEmail: "nope", shippingAddress: "x", lines: [] }), { mode: "create", target: "THIRD_PARTY" });
  for (const k of ["sourceName", "customerName", "customerPhone", "customerEmail", "shippingAddress", "lines"]) assert.ok(e[k], k);
  assert.ok(validateOrderForm(valid({ sourcePlatform: "" }), { mode: "create", target: "THIRD_PARTY" }).sourcePlatform);
  assert.ok(validateOrderForm(valid({ sourceUrl: "ftp://x" }), { mode: "create", target: "THIRD_PARTY" }).sourceUrl);
});
test("third-party lines need a price; website lines do not (the server prices them) unless a price was typed", () => {
  const noPrice = valid({ lines: [line({ unitPrice: null })] });
  assert.ok(validateOrderForm(noPrice, { mode: "create", target: "THIRD_PARTY" })["line.0.unitPrice"]);
  assert.equal(validateOrderForm({ ...noPrice, sourcePlatform: "BIKUBUY" }, { mode: "create", target: "WEBSITE" })["line.0.unitPrice"], undefined);
  assert.ok(validateOrderForm({ ...noPrice, sourcePlatform: "BIKUBUY", lines: [line({ unitPrice: 1.005, priceEdited: true })] }, { mode: "create", target: "WEBSITE" })["line.0.unitPrice"]);
});
test("items: quantity, duplicates, identity, and discount larger than the items total", () => {
  const e = validateOrderForm(valid({ lines: [line({ quantity: 0 }), line({ key: "k2" }), line({ key: "k3", productVariationId: undefined, sku: "" })], discountAmount: 99999 }), { mode: "create", target: "THIRD_PARTY" });
  assert.ok(e["line.0.quantity"]);
  assert.ok(e["line.1.sku"], "duplicate variation");
  assert.ok(e["line.2.sku"], "no product / SKU");
  assert.ok(validateOrderForm(valid({ discountAmount: 99999 }), { mode: "create", target: "THIRD_PARTY" }).discountAmount);
});
test("website create: partial payment needs an amount; manual order number needs a value", () => {
  const w = valid({ sourcePlatform: "BIKUBUY", initialPaymentStatus: "PARTIALLY_PAID", paymentAmount: null, orderNumberMode: "MANUAL", manualOrderNumber: "" });
  const e = validateOrderForm(w, { mode: "create", target: "WEBSITE" });
  assert.ok(e.paymentAmount && e.manualOrderNumber);
});
test("edit: a conversion needs the confirmation tick; a locked platform is not validated", () => {
  const v = valid({ sourcePlatform: "BIKUBUY", confirmConvertToWebsite: false });
  assert.ok(validateOrderForm(v, { mode: "edit", target: "THIRD_PARTY", converting: true }).confirmConvertToWebsite);
  assert.equal(validateOrderForm({ ...v, confirmConvertToWebsite: true }, { mode: "edit", target: "THIRD_PARTY", converting: true }).confirmConvertToWebsite, undefined);
  assert.deepEqual(validateOrderForm(valid({ sourcePlatform: "", sourceName: "" }), { mode: "edit", target: "THIRD_PARTY", platformLocked: true }), {});
});

// ---- request bodies
test("create body, third-party: every field incl. platform fee, no website-only options, no status", () => {
  const b = buildCreateBody(valid({ sourceUrl: " https://daraz.com/o/1 ", externalOrderId: "DRZ-1", paymentMethod: "bKash", discountAmount: 100, platformFee: 20, division: "Dhaka" }));
  assert.equal(b.sourcePlatform, "OTHER");
  assert.equal(b.sourceName, "Daraz");
  assert.equal(b.sourceUrl, "https://daraz.com/o/1");
  assert.equal(b.externalOrderId, "DRZ-1");
  assert.deepEqual(b.shippingAddressSnapshot, { division: "Dhaka" });
  assert.deepEqual(b.items, [{ productVariationId: "v1", quantity: 2, unitPrice: 450 }]);
  assert.equal(b.platformFee, 20);
  for (const k of ["status", "paymentStatus", "initialStatus", "couponCode", "deliveryZoneId", "customerId"]) assert.equal(k in b, false, k);
});
test("create body, website: ids + quantities only; prices only when 'adjust pricing' is on", () => {
  const w = valid({ sourcePlatform: "BIKUBUY", sourceName: "ignored", couponCode: " SAVE10 ", deliveryZoneId: "z1", discountAmount: 50 });
  const plain = buildCreateBody(w);
  assert.equal(plain.sourcePlatform, "BIKUBUY");
  assert.equal("sourceName" in plain, false);
  assert.equal(plain.couponCode, "SAVE10");
  assert.deepEqual(plain.items, [{ productVariationId: "v1", productId: "p1", quantity: 2 }]);
  assert.equal("discountAmount" in plain, false);
  const adj = buildCreateBody({ ...w, adjustPricing: true, deliveryCharge: 80, lines: [line({ priceEdited: true, unitPrice: 400 })] });
  assert.equal(adj.discountAmount, 50);
  assert.equal(adj.deliveryCharge, 80);
  assert.deepEqual(adj.items, [{ productVariationId: "v1", productId: "p1", quantity: 2, unitPrice: 400 }]);
});
test("edit body never carries status / payment status / identity, and sends the platform only when changed", () => {
  const original = valid({ sourceName: "Daraz", externalOrderId: "DRZ-1" });
  const same = buildEditBody(original, { kind: "THIRD_PARTY", platformLocked: false, original, expectedUpdatedAt: "2026-11-22T10:00:00.000Z" });
  for (const k of ["status", "paymentStatus", "orderNumber", "externalOrderId", "sourcePlatform", "sourceName", "total"]) assert.equal(k in same, false, k);
  assert.equal(same.expectedUpdatedAt, "2026-11-22T10:00:00.000Z");
  const moved = buildEditBody({ ...original, sourceName: "Pickaboo" }, { kind: "THIRD_PARTY", platformLocked: false, original });
  assert.equal(moved.sourceName, "Pickaboo");
  assert.equal(moved.sourcePlatform, "OTHER");
  const conv = buildEditBody({ ...original, sourcePlatform: "BIKUBUY", confirmConvertToWebsite: true }, { kind: "THIRD_PARTY", platformLocked: false, original });
  assert.equal(conv.sourcePlatform, "BIKUBUY");
  assert.equal(conv.confirmConvertToWebsite, true);
  assert.equal("sourceName" in conv, false);
  const locked = buildEditBody({ ...original, sourcePlatform: "FACEBOOK" }, { kind: "THIRD_PARTY", platformLocked: true, original });
  assert.equal("sourcePlatform" in locked, false, "a locked platform is never sent");
  const web = buildEditBody(valid({ sourcePlatform: "BIKUBUY", deliveryZoneId: "z1" }), { kind: "WEBSITE", platformLocked: true, original: valid() });
  assert.equal("sourcePlatform" in web, false);
  assert.deepEqual(web.items, [{ productVariationId: "v1", productId: "p1", quantity: 2 }], "website lines keep their price unless edited");
});
test("formFromOrder reads a third-party order and a website order", () => {
  const tp = formFromOrder({ importSource: "Daraz", sourcePlatform: "OTHER", sourceName: "Daraz", externalOrderId: "DRZ-1", customerName: "A B", customerPhone: "0171", shippingAddressSnapshot: { division: "Dhaka" }, discountAmount: "100.00", platformFee: "0.00", paymentMethodSnapshot: "bKash",
    items: [{ id: "i1", productId: "p1", productVariationId: "v1", skuSnapshot: "TS", productNameSnapshot: "Tee", quantity: 2, unitPrice: "450.00" }] });
  assert.equal(tp.sourcePlatform, "OTHER");
  assert.equal(tp.sourceName, "Daraz");
  assert.equal(tp.division, "Dhaka");
  assert.equal(tp.discountAmount, 100);
  assert.equal(tp.lines[0].unitPrice, 450);
  assert.equal(tp.lines[0].priceEdited, false);
  const web = formFromOrder({ sourcePlatform: "FACEBOOK", creationChannel: "ADMIN", customerName: "X", items: [] });
  assert.equal(web.sourcePlatform, "BIKUBUY", "a website order is always shown on the Website platform");
});

test("the constants orderForm.ts mirrors agree with orderPlatformRules.ts", async () => {
  const fs = await import("node:fs");
  const form = fs.readFileSync(new URL("../../src/lib/orderForm.ts", import.meta.url), "utf8");
  const rules = await import("../../src/lib/orderPlatformRules.ts");
  assert.match(form, new RegExp(`WEBSITE_PLATFORM = "${rules.WEBSITE_PLATFORM}"`));
  for (const [k, v] of Object.entries(rules.CHANNEL_DEFAULT_NAME)) assert.match(form, new RegExp(`${k}: "${v}"`));
  for (const c of ["WEBSITE", "OTHER"]) assert.equal(rules.needsPlatformName(c), true);
  assert.match(form, /channel === "WEBSITE" \|\| channel === "OTHER"/);
});

import { itemsEditBlocker } from "../../src/lib/orderForm.ts";
test("items edit limits mirror the server: website Pending only; third-party before shipping; invoice / payment block both", () => {
  const st = (x) => ({ kind: "WEBSITE", status: "PENDING", paymentStatus: "UNPAID", hasInvoice: false, paymentCount: 0, ...x });
  assert.equal(itemsEditBlocker(st()), null);
  assert.equal(itemsEditBlocker(st({ paymentCount: 1 })), null, "one untouched COD row is allowed on a website order");
  assert.match(itemsEditBlocker(st({ status: "CONFIRMED" })), /only be changed while it is Pending/);
  assert.match(itemsEditBlocker(st({ kind: "THIRD_PARTY", status: "SHIPPED" })), /before the order is shipped/);
  assert.equal(itemsEditBlocker(st({ kind: "THIRD_PARTY", status: "PROCESSING" })), null);
  assert.match(itemsEditBlocker(st({ hasInvoice: true })), /invoice/);
  assert.match(itemsEditBlocker(st({ paymentStatus: "PAID" })), /payment/);
  assert.match(itemsEditBlocker(st({ kind: "THIRD_PARTY", paymentCount: 1 })), /payment/);
  assert.match(itemsEditBlocker(st({ deleted: true })), /Restore/);
});
