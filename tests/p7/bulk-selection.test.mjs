// Run with: node --experimental-strip-types --test tests/p7/bulk-selection.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  applySelection, describeScope, verdictFor, canAdvanceInBulk,
  BULK_ORDER_FORWARD, BULK_MAX_ORDERS, BULK_MAX_PRODUCTS,
} from "../../src/lib/bulkSelection.ts";

test("selection is de-duplicated and kept as strings", () => {
  assert.deepEqual(applySelection(["a", "b", "a", 7], 10), { keys: ["a", "b", "7"], refused: false });
});

test("a selection above the limit is REFUSED (previous selection is kept by the caller)", () => {
  const many = Array.from({ length: BULK_MAX_ORDERS + 1 }, (_, i) => `o${i}`);
  assert.deepEqual(applySelection(many, BULK_MAX_ORDERS), { keys: [], refused: true });
  assert.equal(applySelection(many.slice(0, BULK_MAX_ORDERS), BULK_MAX_ORDERS).refused, false);
  assert.equal(BULK_MAX_PRODUCTS, 100);
});

test("scope text never implies that all filtered records are selected", () => {
  const t = describeScope({ selected: 10, pageRows: 10, filteredTotal: 243, noun: "product" });
  assert.match(t, /10 products selected/);
  assert.match(t, /only the 10 products visible on this page/);
  assert.match(t, /243 products match the current filters — the rest are NOT selected/);
});

test("scope text is quiet when the page IS the whole result set, and singular is correct", () => {
  const t = describeScope({ selected: 1, pageRows: 1, filteredTotal: 1, noun: "order" });
  assert.match(t, /1 order selected/);
  assert.doesNotMatch(t, /NOT selected/);
});

test("verdicts: success / partial / failed / nothing", () => {
  assert.equal(verdictFor({ updated: 3, unchanged: 1, skipped: 0, failed: 0 }), "success");
  assert.equal(verdictFor({ updated: 2, unchanged: 0, skipped: 1, failed: 1 }), "partial");
  assert.equal(verdictFor({ updated: 0, unchanged: 0, skipped: 2, failed: 1 }), "failed");
  assert.equal(verdictFor({ updated: 0, unchanged: 0, skipped: 0, failed: 0 }), "nothing");
  // only "unchanged": not a failure
  assert.equal(verdictFor({ updated: 0, unchanged: 4, skipped: 0, failed: 0 }), "success");
});

test("order bulk policy mirror: only forward fulfilment steps; terminal/financial states are not selectable", () => {
  assert.deepEqual(BULK_ORDER_FORWARD, { PENDING: "CONFIRMED", CONFIRMED: "PROCESSING", PROCESSING: "READY_TO_SHIP", READY_TO_SHIP: "SHIPPED" });
  for (const s of ["PENDING", "CONFIRMED", "PROCESSING", "READY_TO_SHIP"]) assert.equal(canAdvanceInBulk(s), true);
  for (const s of ["SHIPPED", "COMPLETED", "CANCELLED", "RETURNED", "REFUNDED", "FAILED_DELIVERY"]) assert.equal(canAdvanceInBulk(s), false);
});
