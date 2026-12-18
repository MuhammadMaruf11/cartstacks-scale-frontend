// Plain-assert tests (run with: npx tsx src/lib/printDocuments.test.ts); no test framework is installed.
import assert from "node:assert/strict";
import { PRINT_MAX_ORDERS, checkHeadline, clampPrintIds, confirmLabel, printableIds, printedNote, reprintCount, type PrintCheckRow } from "./printDocuments.ts";

const row = (id: string, printable: boolean, printCount = 0, lastPrintedAt: string | null = null): PrintCheckRow => ({ id, orderNumber: `B-${id}`, printable, reason: printable ? null : "no", printCount, lastPrintedAt });

assert.deepEqual(printableIds([row("a", true), row("b", false), row("c", true)]), ["a", "c"]);
assert.equal(reprintCount([row("a", true, 2), row("b", false, 3), row("c", true, 0)]), 1, "only printable rows count");

assert.equal(checkHeadline({ requested: 5, printableCount: 3 }), "3 of 5 orders can be printed; 2 will be skipped.");
assert.equal(checkHeadline({ requested: 1, printableCount: 1 }), "1 of 1 order can be printed.");

assert.equal(confirmLabel("INVOICE", 1), "Print invoice (1 order)");
assert.equal(confirmLabel("INVOICE", 4), "Print invoices (4 orders)");
assert.equal(confirmLabel("SHIPPING_LABEL", 2), "Print labels (2 orders)");
assert.equal(confirmLabel("PICKING_LIST", 7), "Print checklist (7 orders)");

assert.equal(printedNote({ printCount: 0, lastPrintedAt: null }), "Not printed yet");
assert.match(printedNote({ printCount: 2, lastPrintedAt: "2026-11-23T18:30:00Z" }), /^Printed 2 times, last 24 Nov 2026/);
assert.equal(printedNote({ printCount: 1, lastPrintedAt: null }), "Printed 1 time");

const many = Array.from({ length: PRINT_MAX_ORDERS + 5 }, (_, i) => `o${i}`);
const c = clampPrintIds([...many, "o0", ""]);
assert.equal(c.ids.length, PRINT_MAX_ORDERS);
assert.equal(c.truncated, true);
assert.deepEqual(clampPrintIds(["a", "a", "b"]), { ids: ["a", "b"], truncated: false });
console.log("printDocuments: all assertions passed");
