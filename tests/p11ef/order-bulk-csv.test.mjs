// Run from the frontend root: node --experimental-strip-types tests/p11ef/order-bulk-csv.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { bulkActions, buildEdits, cellOf, filterOrders, flattenErrors, progressPercent, orderRef, COLUMN_REFERENCE } from "../../src/lib/orderBulkCsv.ts";

const order = (over) => ({
  id: "o1", groupIndex: 0, operation: "CREATE", platformName: "Daraz", platformOrderId: "D-1", orderNumber: null, status: "INVALID",
  errors: [], warnings: [], summary: {}, changes: [], orderId: null, attempts: 0, processedAt: null,
  rows: [{ rowNumber: 2, cells: { sku: "A", quantity: "2.5", unit_price: "450" } }], ...over,
});
const b = (over) => ({ status: "PREVIEWED", validOrders: 2, invalidOrders: 1, failedOrders: 0, partialOrders: 0, lockedAt: null, ...over });

test("actions follow the batch state", () => {
  assert.deepEqual(bulkActions(b()), { canConfirm: true, canDiscard: true, canCorrect: true, canContinue: false, canRetry: false, hasErrorReport: true });
  assert.equal(bulkActions(b({ validOrders: 0 })).canConfirm, false); // nothing valid: never executable
  const done = bulkActions(b({ status: "COMPLETED_WITH_ERRORS", validOrders: 0, invalidOrders: 0, failedOrders: 2 }));
  assert.equal(done.canRetry, true);
  assert.equal(done.canCorrect, false); // an executed batch can no longer be edited
  assert.equal(done.canConfirm, false);
  const now = Date.now();
  const live = bulkActions(b({ status: "PROCESSING", lockedAt: new Date(now - 1000).toISOString() }), now);
  assert.equal(live.canContinue, false); // another request holds the lease
  const stale = bulkActions(b({ status: "PROCESSING", lockedAt: new Date(now - 6 * 60 * 1000).toISOString() }), now);
  assert.equal(stale.canContinue, true);
  assert.equal(bulkActions(b({ status: "COMPLETED", invalidOrders: 0 })).hasErrorReport, false);
  assert.equal(bulkActions(b({ status: "CANCELLED" })).canConfirm, false);
});

test("errors are flattened with row, field, reason and sorted by row", () => {
  const orders = [
    order({ errors: [{ row: 5, field: "sku", message: "x" }, { row: 2, field: "quantity", message: "must be a whole number" }] }),
    order({ id: "o2", groupIndex: 1, status: "VALID", errors: [{ row: 9, field: "status", message: "ignored: valid order" }] }),
    order({ id: "o3", groupIndex: 2, status: "FAILED", errors: [{ row: 3, field: "operation", message: "boom" }] }),
  ];
  const flat = flattenErrors(orders, ["INVALID", "FAILED", "PARTIAL"]);
  assert.deepEqual(flat.map((e) => [e.row, e.field]), [[2, "quantity"], [3, "operation"], [5, "sku"]]);
  assert.equal(flat[0].orderRef, "Daraz / D-1");
  assert.equal(flattenErrors(orders).length, 4);
});

test("only really changed cells are sent as corrections", () => {
  const orders = [order()];
  assert.equal(cellOf(orders, 2, "quantity"), "2.5");
  assert.equal(cellOf(orders, 99, "quantity"), "");
  const edits = buildEdits({ "2|quantity": "3", "2|sku": "A", "2|unit_price": "450.00", "bad": "x" }, orders);
  assert.deepEqual(edits, [{ rowNumber: 2, field: "quantity", value: "3" }, { rowNumber: 2, field: "unit_price", value: "450.00" }]);
  assert.deepEqual(buildEdits({}, orders), []);
});

test("filters, progress and labels", () => {
  const os = [order({ status: "VALID" }), order({ id: "b", status: "INVALID" }), order({ id: "c", status: "CREATED" }), order({ id: "d", status: "PARTIAL" }), order({ id: "e", status: "UNCHANGED" })];
  assert.equal(filterOrders(os, "VALID").length, 1);
  assert.equal(filterOrders(os, "DONE").length, 1);
  assert.equal(filterOrders(os, "PROBLEM").length, 2);
  assert.equal(filterOrders(os, "NO_CHANGE").length, 1);
  assert.equal(filterOrders(os, "ALL").length, 5);
  assert.equal(progressPercent({ totalOrders: 10, validOrders: 5, invalidOrders: 2, unchangedOrders: 0 }), 38);
  assert.equal(progressPercent({ totalOrders: 3, validOrders: 0, invalidOrders: 3, unchangedOrders: 0 }), 100);
  assert.equal(orderRef({ platformName: "Bikubuy", platformOrderId: null, orderNumber: "BK-1" }), "Bikubuy / BK-1");
  assert.ok(COLUMN_REFERENCE.length > 8);
});
