// Run with: npx tsx --test tests/p10/accounting-format.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { bdt, CATEGORY_LABEL, STATUS_LABEL } from "../../src/app/admin/accounting/_components/format.ts";

// Digit grouping (1,234,567 vs 12,34,567) depends on the ICU data of the runtime, so
// only what must hold everywhere is asserted: sign, exactly two decimals, the digits.
const plain = (s) => s.replace(/,/g, "");
test("bdt always shows the taka sign and exactly two decimals", () => {
  assert.equal(plain(bdt(0)), "৳0.00");
  assert.equal(plain(bdt("1250.5")), "৳1250.50");
  assert.equal(plain(bdt(1234567.891)), "৳1234567.89");
});

test("bdt never prints NaN for missing values", () => {
  assert.equal(bdt(null), "৳0.00");
  assert.equal(bdt(undefined), "৳0.00");
});

test("category labels are readable", () => {
  assert.equal(CATEGORY_LABEL("DELIVERY_COURIER"), "Delivery courier");
  assert.equal(CATEGORY_LABEL("OTHER"), "Other");
});

test("every order status the backend can return has a label", () => {
  for (const s of ["PENDING","CONFIRMED","PROCESSING","READY_TO_SHIP","SHIPPED","COMPLETED","CANCELLED","RETURNED","REFUNDED","FAILED_DELIVERY"]) {
    assert.ok(STATUS_LABEL[s], s);
  }
});
