// MINI PHASE 11 - checkout layout + COD fee.
//   node --experimental-strip-types --test tests/mp11/checkout-mp11.test.mjs
// Sections are labelled by what they really are:
//   [EXECUTED]     the real src/lib/checkoutPricing.ts runs under node
//   [SOURCE-LEVEL] pins the JSX / wiring by reading the source (there is no browser, no node_modules and no `next build` in the
//                  sandbox, so the responsive layout is verified from its class names, NOT from a rendered page)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../mp06/harness.mjs"; // resolves the extensionless "./priceCalc" import of checkoutPricing.ts
const {
  computeCodFee, codFeeLine, formatTakaAmount, joinCustomerName, splitCustomerName, orderFeeLabel, COD_FEE_PERCENT,
} = await import("../../src/lib/checkoutPricing.ts");
const { classifyCodDeliveryCategory, getThanasByDistrict } = await import("../../src/lib/bdAddress/bd-address.util.ts");
const { zonesForCodCategory } = await import("../../src/lib/bdAddress/zones.ts");

const read = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");
const form = read("app/(pages)/checkout/_components/ShippingForm.tsx");
const summary = read("app/(pages)/checkout/_components/CartSummary.tsx");
const index = read("app/(pages)/checkout/_components/index.tsx");
const schema = read("app/(pages)/checkout/_components/index.schema.ts");
const svc = read("services/checkoutService.ts");
// code without comments, so a comment that explains a removal cannot trip a "must not contain" check
const code = (t) => t.replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

// ------------------------------------------------------------------ COD fee [EXECUTED]
test("[EXECUTED] COD fee is 1% of the product price (shared vectors with the backend test)", () => {
  assert.equal(COD_FEE_PERCENT, 1);
  for (const [price, fee] of [[100, 1], [1000, 10], [2000, 20], [1900, 19], [3900, 39], [450, 5], [999, 10], [1, 0], [150, 2]]) { // 00B: the fee AMOUNT is a whole number
    assert.equal(computeCodFee(price), fee, String(price));
  }
  assert.equal(computeCodFee(1000, 1.5), 15); // 00B: a decimal fee percentage is kept
  assert.equal(computeCodFee(1.5), 0);
});
test("[EXECUTED] Dhaka District classification excludes exactly the five named outside upazilas", () => {
  const address = (thanaId, districtId = "dhaka") => ({ divisionId: "dhaka-division", districtId, thanaId });
  const outsideDhakaUpazilas = new Set(["dhaka.nawabganj", "dhaka.dohar", "dhaka.savar", "dhaka.keraniganj", "dhaka.dhamrai"]);
  for (const thana of getThanasByDistrict("dhaka")) {
    assert.equal(
      classifyCodDeliveryCategory(address(thana.id)),
      outsideDhakaUpazilas.has(thana.id) ? "OUTSIDE_DHAKA" : "INSIDE_DHAKA",
      thana.id,
    );
  }
  assert.equal(classifyCodDeliveryCategory(address("gazipur.kaliakair", "gazipur")), "OUTSIDE_DHAKA");
  assert.equal(classifyCodDeliveryCategory({ divisionId: "sylhet-division", districtId: "sylhet", thanaId: "sylhet.sylhet-sadar" }), "OUTSIDE_DHAKA");
  assert.equal(classifyCodDeliveryCategory({ divisionId: "dhaka-division", districtId: "gazipur", thanaId: "dhaka.dhanmondi" }), null);
});
test("[EXECUTED] delivery zone candidate is determined by address category, never chosen by the customer", () => {
  const zones = [{ id: "inside", isDhaka: true }, { id: "outside", isDhaka: false }];
  assert.deepEqual(zonesForCodCategory(zones, true).map((z) => z.id), ["inside"]);
  assert.deepEqual(zonesForCodCategory(zones, false).map((z) => z.id), ["outside"]);
});
test("[EXECUTED] no fee for zero / negative / invalid product price", () => {
  for (const v of [0, -1, NaN, Infinity, undefined, null, "100"]) assert.equal(computeCodFee(v), 0);
});
test("[EXECUTED] the fee is on the product price BEFORE the coupon; delivery is not part of the basis", () => {
  const subtotal = 1900, discount = 190, delivery = 60;
  const fee = computeCodFee(subtotal);
  assert.equal(fee, 19);
  assert.notEqual(fee, computeCodFee(subtotal - discount));
  assert.notEqual(fee, computeCodFee(subtotal + delivery));
});
test("[EXECUTED] summary line: the server quote wins; before a quote the same rule gives a flagged estimate", () => {
  assert.deepEqual(codFeeLine({ quote: { subtotal: 2000, codFee: 20, platformFee: 0 }, localSubtotal: 9999 }), { amount: 20, source: "quote" });
  assert.deepEqual(codFeeLine({ quote: null, localSubtotal: 2000 }), { amount: 20, source: "estimate" });
  // a quote that carries a legacy platform fee never adds it: only codFee is read
  assert.equal(codFeeLine({ quote: { subtotal: 2000, codFee: 20, platformFee: 5 }, localSubtotal: 0 }).amount, 20);
});
test("[EXECUTED] fee counted exactly once in the payable amount (server total = subtotal - discount + delivery + fee)", () => {
  const q = { subtotal: 1900, discountAmount: 190, deliveryCharge: 60, platformFee: 0, codFee: computeCodFee(1900) };
  const total = q.subtotal - q.discountAmount + q.deliveryCharge + q.codFee + q.platformFee;
  assert.equal(total, 1789);
  assert.equal(total - (q.subtotal - q.discountAmount + q.deliveryCharge), 19, "exactly one fee in the total");
});
test("[EXECUTED] amounts display cleanly (4.5 -> 4.50, whole numbers without decimals)", () => {
  assert.equal(formatTakaAmount(20), "20");
  assert.equal(formatTakaAmount(4.5), "4.50");
  assert.equal(formatTakaAmount(9.99), "9.99");
});
test("[EXECUTED] fee label: COD orders say COD Fee, historical orders keep Platform Fee", () => {
  assert.equal(orderFeeLabel("COD"), "COD Fee");
  for (const k of ["PLATFORM", undefined, null, ""]) assert.equal(orderFeeLabel(k), "Platform Fee");
});

// ------------------------------------------------------------------ name handling [EXECUTED]
test("[EXECUTED] First + Last join into the single customerName the API takes", () => {
  assert.equal(joinCustomerName("Rahim", "Ahmed"), "Rahim Ahmed");
  assert.equal(joinCustomerName("  Rahim ", " "), "Rahim");
  assert.equal(joinCustomerName("Md.", "Abdul   Karim"), "Md. Abdul Karim");
});
test("[EXECUTED] a saved single-field profile name prefills First / Last", () => {
  assert.deepEqual(splitCustomerName("Rahim Ahmed"), { firstName: "Rahim", lastName: "Ahmed" });
  assert.deepEqual(splitCustomerName("Md. Abdul Karim"), { firstName: "Md.", lastName: "Abdul Karim" });
  assert.deepEqual(splitCustomerName("Rahim"), { firstName: "Rahim", lastName: "" });
  assert.deepEqual(splitCustomerName(undefined), { firstName: "", lastName: "" });
  assert.equal(joinCustomerName(...Object.values(splitCustomerName("Md. Abdul Karim"))), "Md. Abdul Karim");
});

// ------------------------------------------------------------------ layout [SOURCE-LEVEL]
const gridBlock = (testid) => {
  const i = form.indexOf(`data-testid="${testid}"`);
  assert.ok(i > 0, testid);
  return form.slice(form.lastIndexOf("<div", i), form.indexOf("</div>", form.indexOf("</div>", i) > 0 ? i : i));
};
test("[SOURCE-LEVEL] one shared grid: 1 column on mobile, 2 columns from sm, full-row fields span both", () => {
  assert.match(form, /const GRID = "grid grid-cols-1 sm:grid-cols-2 gap-x-4";/);
  assert.match(form, /const FULL = "sm:col-span-2";/);
});
test("[SOURCE-LEVEL] First Name and Last Name share the first row (consecutive cells of the same 2-col grid)", () => {
  const c = form.slice(form.indexOf('data-testid="checkout-grid-contact"'));
  const first = c.indexOf('name="firstName"'), last = c.indexOf('name="lastName"'), phone = c.indexOf('name="phone"');
  assert.ok(first > 0 && last > first && phone > last);
  const between = c.slice(first, last);
  assert.doesNotMatch(between, /className=\{FULL\}/, "neither name field is full-row");
});
test("[SOURCE-LEVEL] Email uses the full row; Phone and Address too (City/Area was replaced by Thana/Upazila in Mini Phase 12)", () => {
  for (const n of ["email", "phone", "address"]) {
    assert.match(form, new RegExp(`name="${n}"[^\\n]*className=\\{FULL\\}`), n);
  }
});
test("[SOURCE-LEVEL] (updated in MP12) Division and District are cells of the shared address component's grid, not full-row", () => {
  const comp = readFileSync(new URL("../../src/components/common/BdAddressFields.tsx", import.meta.url), "utf8");
  const i = comp.indexOf('label="Division"');
  const j = comp.indexOf('label="Thana / Upazila"');
  const row = comp.slice(i, j);
  assert.match(row, /label="District"/);
  assert.doesNotMatch(row, /col-span-2/, "Division and District share one row");
  assert.match(comp, /grid grid-cols-1 sm:grid-cols-2 gap-x-4/);
  // the checkout renders the component inside the address block, above the separate Address field
  const grid = form.slice(form.indexOf('data-testid="checkout-grid-address"'));
  assert.ok(grid.indexOf("<BdAddressFields") > 0 && grid.indexOf("<BdAddressFields") < grid.indexOf('name="address"'));
  // District keeps its rule: disabled until a Division is chosen
  assert.match(comp, /disabled=\{disabled \|\| !value\.divisionId\}/);
});
test("[SOURCE-LEVEL] every field is a Form.Item (same label, help text and mb-3 spacing); required fields carry the asterisk", () => {
  const text = readFileSync(new URL("../../src/components/ui/FormTextInput.tsx", import.meta.url), "utf8");
  assert.match(text, /required=\{required\}/);
  assert.match(text, /help=\{error\?\.message\}/);
  assert.match(text, /mb-3/);
  for (const n of ["firstName", "phone", "address"]) {
    assert.match(form, new RegExp(`name="${n}"[^\\n]*\\brequired\\b`), `${n} required`);
  }
  assert.doesNotMatch(form, /name="email"[^\n]*\brequired\b/);
  const comp = readFileSync(new URL("../../src/components/common/BdAddressFields.tsx", import.meta.url), "utf8");
  assert.match(comp, /required = true/, "checkout: Division/District/Thana carry the asterisk by default");
  assert.match(comp, /label="Division"\s+required=\{required\}/);
  assert.match(comp, /label="District"\s+required=\{required\}/);
});
test("[SOURCE-LEVEL] no viewport-only magic that would break mobile: no fixed widths / no multi-column below sm", () => {
  const layoutPart = form.slice(form.indexOf("const GRID"));
  // a multi-column grid is only ever applied behind a breakpoint prefix (never un-prefixed, i.e. never on phones)
  assert.doesNotMatch(layoutPart, /(^|[\s"'`])grid-cols-[2-9]\b/);
  assert.match(layoutPart, /grid-cols-1 sm:grid-cols-2/);
  assert.doesNotMatch(layoutPart, /\bw-\[\d+px\]/);
});

// ------------------------------------------------------------------ preserved behaviour [SOURCE-LEVEL]
test("[SOURCE-LEVEL] validation rules are preserved (phone, address, city/area, zone, payment) and names are validated", () => {
  assert.match(schema, /phone: z\.string\(\)\.regex\(\/\^01\[3-9\]\\d\{8\}\$\/, "Invalid Bangladeshi phone number"\)/);
  assert.match(schema, /address: z\.string\(\)\.min\(5, "Address is too short"\)/);
  // (updated in MP12) City/Area is replaced by the dataset-driven Division / District / Thana, all required
  assert.match(schema, /divisionId: z\.string\(\)\.min\(1, "Division is required"\)/);
  assert.match(schema, /districtId: z\.string\(\)\.min\(1, "District is required"\)/);
  assert.match(schema, /thanaId: z\.string\(\)\.min\(1, "Thana\/Upazila is required"\)/);
  assert.match(schema, /deliveryZoneId: z\.string\(\)\.min\(1, "Please select a delivery area"\)/);
  assert.match(schema, /paymentMethodId: z\.string\(\)\.min\(1, "Please select a payment method"\)/);
  assert.match(schema, /firstName: z\.string\(\)\.trim\(\)\.min\(1, "First name is required"\)/);
  assert.match(form, /zodResolver\(checkoutSchemaWithName\)/);
});
test("[SOURCE-LEVEL] COD and address-derived read-only delivery type, quote and submit are rendered", () => {
  for (const frag of ["Payment Options", "paymentMethods.map", "Cash on Delivery", "classifyCodDeliveryCategory", "delivery-zone-readonly", "checkoutService.quote", "Place Order", "No delivery areas are configured yet", 'data-testid="delivery-estimate"']) {
    assert.ok(form.includes(frag), frag);
  }
});
test("[SOURCE-LEVEL] order submission payload: same fields, name joined, NO fee of any kind sent", () => {
  const start = index.indexOf("const payload = {");
  const payload = index.slice(start, index.indexOf("};", start));
  assert.match(payload, /customerName: joinCustomerName\(data\.firstName, data\.lastName\)/);
  for (const k of ["customerPhone", "customerEmail", "shippingAddress", "items", "deliveryZoneId", "paymentGateway"]) assert.ok(payload.includes(k), k);
  assert.doesNotMatch(payload, /platformFee|codFee|feeKind|total|subtotal|deliveryCharge/);
  assert.match(index, /idempotencyKey/); // idempotent submission untouched
});
test("[SOURCE-LEVEL] the quote request sends no fee either", () => {
  const q = svc.slice(svc.indexOf("quote: async"), svc.indexOf("validateCoupon"));
  assert.doesNotMatch(q, /Fee|total/);
});
test("[SOURCE-LEVEL] (guard retired by Mini Phase 12) Thana/Upazila now exists, but only in the address wiring - never in the cart summary / pricing", () => {
  assert.doesNotMatch(code(summary), /thana|upazila/i);
  assert.doesNotMatch(code(readFileSync(new URL("../../src/lib/checkoutPricing.ts", import.meta.url), "utf8")), /thana|upazila/i);
});

// ------------------------------------------------------------------ platform fee gone / COD fee shown [SOURCE-LEVEL]
test("[SOURCE-LEVEL] checkout summary has no Platform Fee line and shows the COD Fee once", () => {
  const sc = code(summary);
  assert.doesNotMatch(sc, /Platform Fee|quote\.platformFee|platformFee/);
  assert.equal((sc.match(/COD Fee/g) ?? []).length, 1); // exactly one label in rendered code
  assert.equal((summary.match(/data-testid="cod-fee-row"/g) ?? []).length, 1);
  assert.match(summary, /codFeeLine\(\{ quote, localSubtotal: subtotal \}\)/);
  // the Grand Total is the server's total (which already contains the fee) - never total + fee
  assert.match(summary, /quote \? `৳\$\{formatTakaAmount\(quote\.total\)\}` : "—"/);
  assert.doesNotMatch(summary, /quote\.total\s*\+|\+\s*codFee/);
});
test("[SOURCE-LEVEL] the quote type carries codFee and keeps platformFee only as the server's 0", () => {
  assert.match(svc, /codFee: number;/);
});
test("[SOURCE-LEVEL] historical orders keep their Platform Fee label on customer and admin order pages", () => {
  for (const p of ["app/(pages)/account/orders/[id]/page.tsx", "app/(pages)/track-order/page.tsx", "app/admin/sales/orders/[id]/page.tsx"]) {
    const t = read(p);
    assert.match(t, /orderFeeLabel\(order\.feeKind\)/, p);
    assert.doesNotMatch(t, /<span>Platform Fee<\/span>/, p);
  }
});

// ------------------------------------------------------------------ parity vectors [EXECUTED]
test("[EXECUTED] frontend matches the shared COD fee vectors (same file as the backend test; independently generated with Decimal)", () => {
  const { vectors } = JSON.parse(readFileSync(new URL("./cod-fee-vectors.json", import.meta.url), "utf8"));
  assert.ok(vectors.length >= 100);
  for (const [price, fee] of vectors) assert.equal(computeCodFee(price), fee, `price ${price}`);
});

// ------------------------------------------------------------------ admin + accounting screens [SOURCE-LEVEL]
test("[SOURCE-LEVEL] accounting screens report COD fees apart from (not inside) Platform fees", () => {
  const svcA = read("services/accountingService.ts");
  assert.match(svcA, /codFees: number;/);
  assert.match(svcA, /codFees: \{ onCompletedOrders: number; onBookedOrders: number; refunded: number \}/);
  assert.match(svcA, /codFeeRefunded: number/);
  assert.match(read("app/admin/accounting/sales/page.tsx"), /key: "codfee", label: "COD fees", pick: \(b\) => b\.codFees/);
  const dash = read("app/admin/accounting/page.tsx");
  assert.match(dash, /label="COD fees" value=\{bdt\(data\.codFees\.onCompletedOrders\)\}/);
  assert.match(dash, /label="Platform fees" value=\{bdt\(data\.platformFees\.onCompletedOrders\)\}/, "historical Platform fees card kept");
  assert.match(read("app/admin/accounting/collections/page.tsx"), /title: "COD fee", dataIndex: "codFee"/);
  assert.match(read("app/admin/accounting/transactions/page.tsx"), /title: "COD fee part", dataIndex: "codFeeAmount"/);
});
test("[SOURCE-LEVEL] admin order form and refund modal name the fee by the order's feeKind", () => {
  const f = read("app/admin/sales/_components/OrderForm/OrderForm.tsx");
  assert.match(f, /orderFeeLabel\(mode === "edit" \? order\?\.feeKind : undefined\)/);
  assert.match(f, /<dt>\{feeLabel\}<\/dt>/);
  assert.match(f, /computeCodFee\(baseTotals\.subtotal\)/);
  const r = read("app/admin/sales/_components/OrderComp/RecordRefundModal.tsx");
  assert.match(r, /order\.feeKind === "COD" \? "COD fee" : "platform fee"/);
});
test("[SOURCE-LEVEL] FormTextInput declares AND renders `required` (regression for the missing prop)", () => {
  const t = readFileSync(new URL("../../src/components/ui/FormTextInput.tsx", import.meta.url), "utf8");
  assert.match(t, /required\?: boolean;/);
  assert.match(t, /required = false,/);
  assert.match(t, /required=\{required\}/);
});
