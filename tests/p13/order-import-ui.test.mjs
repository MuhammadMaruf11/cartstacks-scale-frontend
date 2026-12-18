import test from "node:test";
import assert from "node:assert/strict";
import { deriveOrderAccess } from "../../src/lib/orderAccess.ts";
import { importActions, IMPORT_ROW_LABEL, IMPORT_BATCH_LABEL } from "../../src/lib/orderImportStatus.ts";

const has = (...keys) => (k) => keys.includes(k);

// 11EK: the legacy adapter-based "Import Orders" screen (OrderImportPanel, useOrderImports, /orders/import) was removed in favour of
// the single Bulk CSV Orders page. Source-pin tests that read those deleted files were retired with them; the pure helper tests
// below still run. The bulk CSV rules are covered by backend order-bulk-csv.plan.test.mjs and tests/p11ef/order-bulk-csv.test.mjs.
test("canImport needs orders.import and nothing else grants it", () => {
  assert.equal(deriveOrderAccess(has("orders.import")).canImport, true);
  assert.equal(
    deriveOrderAccess(has("orders.view", "orders.update", "orders.bulk_update", "orders.create", "orders.delete", "orders.cancel")).canImport,
    false,
  );
});

test("a Staff-like default permission set gets no mutating order controls", () => {
  const a = deriveOrderAccess(has("orders.view", "orders.process", "orders.ship"));
  assert.equal(a.canView, true);
  for (const k of ["canCreate", "canUpdate", "canCancel", "canDelete", "canBulk", "canImport"]) assert.equal(a[k], false, k);
});

test("importActions mirrors batch state", () => {
  assert.deepEqual(importActions({ status: "PREVIEWED", validRows: 3, failedRows: 0 }), { canConfirm: true, canRetry: false, canDiscard: true });
  assert.deepEqual(importActions({ status: "PREVIEWED", validRows: 0, failedRows: 0 }), { canConfirm: false, canRetry: false, canDiscard: true });
  assert.deepEqual(importActions({ status: "COMPLETED_WITH_ERRORS", validRows: 0, failedRows: 2 }), { canConfirm: false, canRetry: true, canDiscard: false });
  assert.deepEqual(importActions({ status: "COMPLETED", validRows: 0, failedRows: 0 }), { canConfirm: false, canRetry: false, canDiscard: false });
  assert.deepEqual(importActions({ status: "PROCESSING", validRows: 5, failedRows: 1 }), { canConfirm: true, canRetry: true, canDiscard: false });
});

test("every server row/batch status has a label", () => {
  for (const s of ["VALID", "INVALID", "DUPLICATE", "IMPORTED", "FAILED"]) assert.ok(IMPORT_ROW_LABEL[s]);
  for (const s of ["PREVIEWED", "PROCESSING", "COMPLETED", "COMPLETED_WITH_ERRORS", "CANCELLED"]) assert.ok(IMPORT_BATCH_LABEL[s]);
});

// ---- 11DG: rows table must not show another batch's rows / stale page or filter ----
import { readFileSync } from "node:fs";
import { keepRowsPlaceholder } from "../../src/lib/orderImportStatus.ts";

test("keepRowsPlaceholder keeps the previous page for the same batch only", () => {
  const prev = { items: [1, 2, 3] };
  assert.equal(keepRowsPlaceholder("b1", prev, ["order-imports", "rows", "b1", "", 1]), prev); // paging / filter inside one batch
  assert.equal(keepRowsPlaceholder("b2", prev, ["order-imports", "rows", "b1", "", 3]), undefined); // another batch: no stale rows
  assert.equal(keepRowsPlaceholder("b1", prev, undefined), undefined); // nothing before
  assert.equal(keepRowsPlaceholder(undefined, prev, ["order-imports", "rows", "b1", "", 1]), undefined);
});

test("every row status the server can store has a distinct colour, so VALID / INVALID / DUPLICATE read differently", async () => {
  const { IMPORT_ROW_COLOR } = await import("../../src/lib/orderImportStatus.ts");
  const colours = ["VALID", "INVALID", "DUPLICATE", "IMPORTED", "FAILED"].map((s) => IMPORT_ROW_COLOR[s]);
  assert.ok(colours.every(Boolean));
  assert.equal(new Set(colours).size, colours.length);
});

// ---- 11DH: frontend permission gating (display only; the backend enforces orders.import on every route) ----
import { importPanelState } from "../../src/lib/orderImportStatus.ts";

test("importPanelState: nothing import-related is shown while permissions load or without orders.import", () => {
  assert.equal(importPanelState(true, false), "loading");
  assert.equal(importPanelState(true, true), "loading"); // even a stale 'true' is not trusted while loading
  assert.equal(importPanelState(false, false), "denied");
  assert.equal(importPanelState(false, true), "ready");
});


test("11EK: the sidebar has exactly the two entry pages (Create Order, Bulk CSV Orders) and no per-kind / legacy import entries; Bulk CSV is gated by orders.import", () => {
  const side = readFileSync(new URL("../../src/app/admin/_components/constant/adminSidebarData.tsx", import.meta.url), "utf8");
  assert.match(side, /name: "Bulk CSV Orders",\s*path: "\/admin\/sales\/orders\/bulk-csv",\s*permission: "orders\.import"/);
  assert.match(side, /name: "Create Order"/);
  for (const gone of ["Website Orders", "Third-party Orders", "Import Orders", "Deleted Orders", "orders/import\"", "orders/website", "orders/third-party"]) {
    assert.equal(side.includes(gone), false, gone);
  }
  const detail = readFileSync(new URL("../../src/app/admin/sales/orders/[id]/page.tsx", import.meta.url), "utf8");
  assert.match(detail, /canImport && \(|order\.importBatchId && canImport/);
  assert.match(detail, /\/admin\/sales\/orders\/bulk-csv/);
  assert.equal(detail.includes("/orders/import"), false);
});
