// Mini Phase 07 - integer-only Product & Variation prices (frontend). Run: node --test tests/mp07/whole-price.test.mjs
// [EXECUTED]     real source modules (src/lib/wholePrice.ts, src/lib/productPurchase.ts, src/store/cart.store.ts) run under node;
//                react / zustand / react-query / toast are the tiny stand-ins of tests/mp06/harness.mjs
// [SOURCE-LEVEL] reads the React components: they need a browser + antd + react-hook-form + zod, which are not installed here,
//                so rendering / typing into the inputs was NOT executed - only that the rule is wired where prices are entered.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../mp06/harness.mjs";

const W = await import("../../src/lib/wholePrice.ts");
const P = await import("../../src/lib/productPurchase.ts");
const { useCartStore } = await import("../../src/store/cart.store.ts");
const src = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const FORM = "src/app/admin/products/_components/ProductsComp/";

// ------------------------------------------------------------------------------------------------ [EXECUTED] the rule
test("[EXECUTED] integers are accepted", () => {
  for (const v of [0, 1, 4500, "4500", " 25 ", W.MAX_WHOLE_PRICE]) assert.equal(W.isWholePrice(v), true, String(v));
});
test("[EXECUTED] decimals are rejected with a clear message, never rounded", () => {
  for (const v of [12.5, 0.01, "12.5", "12.00", ".5"]) {
    const r = W.checkWholePrice(v);
    assert.equal(r.ok, false, String(v));
    assert.match(r.reason, /no decimals/);
  }
});
test("[EXECUTED] negative / NaN / Infinity / invalid / empty / wrong type / too large are rejected", () => {
  for (const v of [-1, "-5", NaN, Infinity, -Infinity, "abc", "1e3", "", null, undefined, true, {}, W.MAX_WHOLE_PRICE + 1]) assert.equal(W.isWholePrice(v), false, String(v));
});

test("[EXECUTED] variation form: price / purchase price / sale price are all checked, with located messages", () => {
  assert.deepEqual(W.variationPriceIssues({ price: 4500, purchasePrice: 3000, salePrice: 4000 }), []);
  assert.deepEqual(W.variationPriceIssues({ price: 4500 }), [], "optional fields may be empty");
  const bad = W.variationPriceIssues({ price: 45.5, purchasePrice: -2, salePrice: 10.25 }, "Variation 3");
  assert.equal(bad.length, 3);
  assert.match(bad[0], /^Variation 3: Sell price must be a whole number/);
  assert.match(bad[1], /Purchase price cannot be negative/);
  assert.match(bad[2], /Sale price must be a whole number/);
  assert.match(W.variationPriceIssues({ price: undefined })[0], /Sell price is required/);
  assert.deepEqual(W.allVariationPriceIssues([{ price: 1 }, { price: 1.5 }]).length, 1);
  assert.deepEqual(W.allVariationPriceIssues(undefined), []);
});

test("[EXECUTED] discount-derived sale price: always whole (00B: the calculated AMOUNT is Math.round-ed, the percentage is not)", () => {
  assert.equal(W.calcSalePrice({ price: 4500, discountType: "PERCENTAGE", discountValue: 10 }), 4050);
  assert.equal(W.calcSalePrice({ price: 4500, discountType: "FLAT", discountValue: 500 }), 4000);
  assert.equal(W.calcSalePrice({ price: 4500, discountType: "NONE", discountValue: 0 }), 4500);
  assert.equal(W.calcSalePrice({ price: 1000, discountType: "FLAT", discountValue: 5000 }), 0, "never negative");
  assert.equal(W.calcSalePrice({ price: 999, discountType: "PERCENTAGE", discountValue: 10 }), 899, "99.9 -> 100 discount -> 899 (00B)");
  assert.deepEqual(W.variationPriceIssues({ price: 4500, discountType: "PERCENTAGE", discountValue: 10, salePrice: 4050 }), []);
  assert.deepEqual(W.variationPriceIssues({ price: 999, discountType: "PERCENTAGE", discountValue: 10, salePrice: 899 }), [], "a calculated fraction is rounded, not rejected");
  const frac = W.variationPriceIssues({ price: 999, discountType: "PERCENTAGE", discountValue: 10, salePrice: 899.1 });
  assert.ok(frac.some((m) => /Sale price must be a whole number/.test(m)), "a MANUAL fractional final price is still rejected: " + frac.join("|"));
  assert.ok(W.variationPriceIssues({ price: 1000, discountType: "PERCENTAGE", discountValue: 2.888 }).some((m) => /at most 2 decimal/.test(m)));
  // floating-point noise on a genuinely whole result is not a "decimal price"
  assert.equal(Number.isInteger(W.calcSalePrice({ price: 4350, discountType: "PERCENTAGE", discountValue: 20 })), true);
  assert.equal(W.calcSalePrice({ price: 4350, discountType: "PERCENTAGE", discountValue: 20 }), 3480);
});

test("[EXECUTED] bulk price change is all-or-nothing and never rounds", () => {
  const rows = [{ price: 1000 }, { price: 999 }];
  assert.deepEqual(W.bulkChangeIssues(rows, { price: { mode: "set", value: 1200 } }), []);
  assert.deepEqual(W.bulkChangeIssues(rows, { price: { mode: "amount", value: -100 } }), []);
  assert.deepEqual(W.bulkChangeIssues(rows, { price: { mode: "percent", value: 10 } }).length, 1, "999 +10% = 1098.9 -> that row blocks the whole change");
  assert.match(W.bulkChangeIssues(rows, { price: { mode: "percent", value: 10 } })[0], /Variation 2: new price 1098\.9 must be a whole number/);
  assert.equal(W.bulkChangeIssues(rows, { price: { mode: "set", value: 10.5 } }).length, 2);
  assert.equal(W.bulkChangeIssues(rows, { purchasePrice: 12.5 })[0], "Purchase price must be a whole number (no decimals)");
  assert.deepEqual(W.bulkChangeIssues(rows, { purchasePrice: 500 }), []);
  assert.equal(W.bulkPriceResult(1000, { mode: "percent", value: 10 }), 1100);
  assert.equal(W.bulkPriceResult(100, { mode: "amount", value: -500 }), 0);
});

test("[EXECUTED] keyboard / paste helpers (UX only): decimal point, comma, exponent and signs are not typeable; digits-only paste", () => {
  for (const k of [".", ",", "e", "E", "-", "+"]) assert.equal(W.isBlockedPriceKey(k), true, k);
  for (const k of ["0", "5", "Backspace", "ArrowLeft", "Tab"]) assert.equal(W.isBlockedPriceKey(k), false, k);
  assert.equal(W.isPasteableWholePrice("4500"), true);
  for (const t of ["12.5", "-3", "1e3", "abc", ""]) assert.equal(W.isPasteableWholePrice(t), false, t);
});

// ------------------------------------------------------------------------------------------------ [EXECUTED] cart uses the validated price as is
test("[EXECUTED] cart line carries the variation's price unchanged (a whole price stays whole; nothing is rounded or recomputed)", () => {
  const product = { id: "p1", name: "Tee", sku: "TEE", thumbnail: "/t.png", gallery: [] };
  const v = (price, extra = {}) => ({ id: "v1", sku: "S", price, salePrice: null, effectivePrice: price, image: null, inventory: { quantity: 5 }, attributeValues: [], ...extra });
  assert.equal(P.buildCartItem(product, v(4500), "").price, 4500);
  assert.equal(P.buildCartItem(product, v(4500, { effectivePrice: undefined, salePrice: 3990 }), "").price, 3990);
  assert.equal(P.buildCartItem(product, v(99.5), "").price, 99.5, "a legacy decimal price is shown/added exactly as stored, not rounded");
  useCartStore.setState({ items: [] });
  const item = P.buildCartItem(product, v(4500), "");
  useCartStore.getState().addItem(item, 2);
  const line = useCartStore.getState().items[0];
  assert.equal(line.price, 4500);
  assert.equal(line.quantity, 2);
});

// ------------------------------------------------------------------------------------------------ [SOURCE-LEVEL] wiring
test("[SOURCE-LEVEL] every place a variation price is typed uses WholePriceInput (no plain InputNumber left on a price)", () => {
  const form = src(`${FORM}variations/VariationForm.tsx`);
  assert.match(form, /<WholePriceInput\s+\{\.\.\.field\}\s+placeholder="Sell Price"/);
  assert.match(form, /<WholePriceInput\s+\{\.\.\.field\}\s+placeholder="Cost price \(optional\)"/);
  assert.match(form, /variationPriceIssues\(/);
  const table = src(`${FORM}variations/VariationTable.tsx`);
  assert.match(table, /<WholePriceInput\s+size="small"[\s\S]{0,80}value=\{r\.price\}/);
  const tab = src(`${FORM}tabs/VariationsTab.tsx`);
  assert.match(tab, /<WholePriceInput[\s\S]{0,80}value=\{defaultPrice\}/);
  assert.match(tab, /<WholePriceInput[\s\S]{0,120}value=\{defaultPurchasePrice\}/);
  assert.match(tab, /bulkChangeIssues\(/);
  const bar = src(`${FORM}variations/VariationBulkBar.tsx`);
  assert.doesNotMatch(bar, /round2/, "the silent 2-decimal rounding of bulk price changes is gone");
  assert.match(bar, /bulkPriceResult\(base, \{ mode, value \}\)/);
});
test("[SOURCE-LEVEL] product form: schema rejects decimals; submit is gated and a failure on the hidden Variations tab is reported", () => {
  const schema = src(`${FORM}ProductSchema.ts`);
  assert.equal((schema.match(/isWholePrice\(n\)/g) || []).length, 4); // price, purchasePrice, salePrice, finalPriceOverride (00B)
  const f = src(`${FORM}ProductFormComp.tsx`);
  assert.match(f, /if \(!checkWholePrices\(data\.variations\)\) return;/);
  assert.match(f, /handleSubmit\(onSubmit, onInvalid\)/);
  assert.doesNotMatch(f, /Math\.round\(.*[pP]rice/, "no price rounding in the product form");
});
test("[SOURCE-LEVEL] the rule is not applied to orders / checkout / accounting screens, and display formatting is untouched", () => {
  for (const f of ["src/lib/orderCrud.ts", "src/lib/orderPricingEdit.ts", "src/lib/orderImportStatus.ts", "src/lib/productPurchase.ts", "src/store/cart.store.ts"]) {
    assert.doesNotMatch(src(f), /wholePrice/, f);
  }
  assert.match(src("src/app/admin/orders/../products/_components/ProductsComp/ProductTable.tsx"), /money\(num\(v\.price\)!\)/, "list still formats with the existing money()");
});
