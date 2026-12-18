// MINI PHASE 00B (frontend) - decimal percentages, whole money amounts, editable final price.
//   node --experimental-strip-types --test tests/p00b/price-calc.test.mjs
// [EXECUTED] src/lib/priceCalc.ts + wholePrice.ts + checkoutPricing.ts run under node; [SOURCE-LEVEL] the React form is pinned by
// reading it (no browser / antd in the sandbox, so typing into the field was NOT executed). Parity with the backend: the vectors
// below are the same ones backend tests/price-calc.test.mjs asserts.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../mp06/harness.mjs";

const C = await import("../../src/lib/priceCalc.ts");
const W = await import("../../src/lib/wholePrice.ts");
const K = await import("../../src/lib/checkoutPricing.ts");
const src = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const FORM = "src/app/admin/products/_components/ProductsComp/";

test("[EXECUTED] 2.88% stays 2.88; 2.888 is rejected, never rounded", () => {
  assert.deepEqual(C.checkPercent(2.88), { ok: true, value: 2.88 });
  assert.equal(C.checkPercent(2.888).ok, false);
  assert.equal(C.checkPercent(101).ok, false);
  assert.deepEqual(C.applyPercentDiscount(1000, 2.88), { percent: 2.88, discountAmount: 29, finalAmount: 971 });
});
test("[EXECUTED] product / coupon / order-level / COD amounts are whole (backend parity vectors)", () => {
  assert.deepEqual(C.calcAutoFinalPrice({ price: 1205, discountType: "PERCENTAGE", discountValue: 10 }), { discountAmount: 121, autoFinalPrice: 1084 });
  assert.equal(W.calcSalePrice({ price: 1000, discountType: "PERCENTAGE", discountValue: 2.88 }), 971);
  assert.equal(C.discountOnSubtotal(3333, "PERCENTAGE", 12.5), 417);
  assert.equal(C.discountOnSubtotal(1000, "FLAT", 120), 120);
  assert.equal(K.computeCodFee(1000, 1.5), 15);
  assert.equal(K.computeCodFee(450), 5);
  const sub = 2392, d = C.discountOnSubtotal(sub, "PERCENTAGE", 2.88), fee = K.computeCodFee(sub);
  assert.deepEqual([d, fee, sub - d + 60 + fee], [69, 24, 2407]); // same as backend
});
test("[EXECUTED] manual final price: whole only; override detection; original calculation untouched", () => {
  for (const ok of [0, 950, "950"]) assert.equal(C.checkFinalPrice(ok).ok, true, String(ok));
  for (const bad of [950.5, "950.5", -1, "abc", "", null, undefined, NaN, Infinity]) assert.equal(C.checkFinalPrice(bad).ok, false, String(bad));
  const row = { price: 1000, discountType: "PERCENTAGE", discountValue: 2.88, salePrice: 950 };
  assert.equal(C.storedFinalPriceIsOverride(row), true);
  assert.equal(C.storedFinalPriceIsOverride({ ...row, salePrice: 971 }), false);
  assert.equal(C.calcAutoFinalPrice(row).autoFinalPrice, 971); // the original calculation is still computable
  assert.ok(W.variationPriceIssues({ ...row, salePrice: 950.5 }).length > 0);
  assert.deepEqual(W.variationPriceIssues(row), []);
});
test("[SOURCE-LEVEL] variation form: final price is an editable whole-number input, not read-only; sends finalPriceOverride", () => {
  const f = src(`${FORM}variations/VariationForm.tsx`);
  assert.doesNotMatch(f, /Final Sale Price[\s\S]{0,400}readOnly/);
  assert.match(f, /precision=\{0\}/);
  assert.match(f, /finalPriceOverride:/);
  assert.match(f, /Reset to calculated/);
  assert.match(src(`${FORM}ProductFormComp.tsx`), /finalPriceOverride:/);
});
test("[SOURCE-LEVEL] table inline price edit and bulk bar keep a manual final price", () => {
  assert.match(src(`${FORM}variations/VariationTable.tsx`), /storedFinalPriceIsOverride\(r\)/);
  assert.match(src(`${FORM}variations/VariationBulkBar.tsx`), /!storedFinalPriceIsOverride\(v\)/);
});
