import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  IMPORT_MAX_FILE_BYTES, clampPage, formatImportAmount, importBatchNotice, importFileProblem, importRunOutcome, importActions,
} from "../../src/lib/orderImportStatus.ts";

// PHASE 11DL - regression tests for the order CSV import UI audit. The first group runs the real pure helpers; the second
// group is SOURCE-PIN tests (they read the component sources, they do not render React).

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const detail = read("../../src/app/admin/sales/orders/[id]/page.tsx");

// ---------------------------------------------------------------- pure helpers
// 11EK: the legacy adapter-based "Import Orders" screen (OrderImportPanel, useOrderImports, /orders/import) was removed in favour of
// the single Bulk CSV Orders page. Source-pin tests that read those deleted files were retired with them; the pure helper tests
// below still run. The bulk CSV rules are covered by backend order-bulk-csv.plan.test.mjs and tests/p11ef/order-bulk-csv.test.mjs.
test("importRunOutcome: success is claimed only when nothing failed and the run really finished", () => {
  const ok = importRunOutcome("confirm", { status: "COMPLETED", importedRows: 3, failedRows: 0, invalidRows: 1, duplicateRows: 1 }, false);
  assert.equal(ok.level, "success");
  assert.match(ok.message, /3 orders imported as Pending and Unpaid/);
  assert.match(ok.message, /2 rows skipped/);
  assert.equal(importRunOutcome("confirm", { status: "COMPLETED", importedRows: 1, failedRows: 0 }, false).message.includes("1 order imported"), true);
});

test("importRunOutcome: failed rows are a warning with the counts, for confirm and for retry", () => {
  for (const kind of ["confirm", "retry"]) {
    const r = importRunOutcome(kind, { status: "COMPLETED_WITH_ERRORS", importedRows: 4, failedRows: 2 }, false);
    assert.equal(r.level, "warning");
    assert.match(r.message, /4 orders imported, 2 rows failed/);
    assert.ok(r.message.startsWith(kind === "confirm" ? "Import" : "Retry"));
  }
});

test("importRunOutcome: a run that stopped with rows left (hasMore / PROCESSING) is never reported as finished", () => {
  const r = importRunOutcome("confirm", { status: "PROCESSING", validRows: 50, importedRows: 200 }, true);
  assert.equal(r.level, "warning");
  assert.match(r.message, /paused with 50 rows still ready/);
  assert.match(r.message, /Confirm import/);
  assert.match(importRunOutcome("retry", { status: "PROCESSING", validRows: 0 }, false).message, /Retry failed rows/);
  assert.equal(importRunOutcome("confirm", null, false).level, "success"); // no batch in the response: generic
});

test("importFileProblem: wrong extension, empty and oversized files are refused before upload; a normal CSV passes", () => {
  assert.equal(importFileProblem({ name: "orders.csv", size: 1000 }), null);
  assert.equal(importFileProblem({ name: "ORDERS.CSV", size: IMPORT_MAX_FILE_BYTES }), null);
  assert.match(importFileProblem({ name: "orders.xlsx", size: 1000 }), /Only CSV/);
  assert.match(importFileProblem({ name: "orders.csv.exe", size: 1000 }), /Only CSV/);
  assert.match(importFileProblem({ name: "orders.csv", size: 0 }), /empty/);
  assert.match(importFileProblem({ name: "orders.csv", size: IMPORT_MAX_FILE_BYTES + 1 }), /2 MB/);
});

test("formatImportAmount: always 2 decimals, a dash for a missing value", () => {
  assert.equal(formatImportAmount(598.5), "৳598.50");
  assert.equal(formatImportAmount(1160), "৳1,160.00");
  assert.equal(formatImportAmount("2860"), "৳2,860.00");
  assert.equal(formatImportAmount(0), "৳0.00");
  for (const v of [null, undefined, "", NaN, "abc"]) assert.equal(formatImportAmount(v), "—");
});

test("clampPage never leaves the table on a page that no longer exists", () => {
  assert.equal(clampPage(2, 0, 20), 1);
  assert.equal(clampPage(3, 41, 20), 3);
  assert.equal(clampPage(4, 41, 20), 3);
  assert.equal(clampPage(0, 100, 20), 1);
  assert.equal(clampPage(5, 20, 20), 1);
});

test("importBatchNotice explains the state of the batch and states the PENDING / UNPAID, stock-neutral behaviour", () => {
  const prev = importBatchNotice({ status: "PREVIEWED", validRows: 5 });
  assert.equal(prev.type, "info");
  assert.match(prev.description, /5 order\(s\) as Pending and Unpaid/);
  assert.match(prev.description, /Stock, coupons and payments are not changed/);
  assert.match(importBatchNotice({ status: "PREVIEWED", validRows: 0 }).message, /No rows are ready/);
  assert.match(importBatchNotice({ status: "COMPLETED_WITH_ERRORS", failedRows: 2 }).message, /2 row\(s\) failed/);
  assert.match(importBatchNotice({ status: "CANCELLED" }).message, /discarded/);
  assert.equal(importBatchNotice({ status: "COMPLETED", failedRows: 0 }), null);
});

test("importActions is unchanged: confirm / retry only where the server allows them", () => {
  assert.equal(importActions({ status: "COMPLETED", validRows: 0, failedRows: 0 }).canRetry, false);
  assert.equal(importActions({ status: "CANCELLED", validRows: 3, failedRows: 1 }).canConfirm, false);
});

// ---------------------------------------------------------------- source pins
