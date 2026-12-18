// Run from the frontend root: node --experimental-strip-types tests/p11eg/order-actions.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  orderKind, orderEditHref, orderViewHref, rowActions, deleteAllowedByState, bulkMenuState, bulkStatusApplies,
  BULK_STATUS_TARGETS, BULK_STATUS_PERMISSION, BULK_STATUS_DESTRUCTIVE, BULK_STATUS_LABEL, BULK_STATUS_NOTE, BULK_FROM, buildBulkEditChanges,
} from "../../src/lib/orderActions.ts";
import { deriveOrderAccess } from "../../src/lib/orderAccess.ts";

const src = (rel) => readFileSync(new URL(`../../src/${rel}`, import.meta.url), "utf8");
const grant = (...keys) => (k) => keys.includes(k);
const ALL = ["orders.view", "orders.update", "orders.process", "orders.ship", "orders.deliver", "orders.cancel", "orders.return", "orders.refund", "orders.delete", "orders.restore", "orders.edit_pricing", "orders.bulk_update"];
const accessOf = (...keys) => deriveOrderAccess(grant(...keys));
const web = (status, paymentStatus = "UNPAID", o = {}) => ({ id: "w1", status, paymentStatus, importSource: null, creationChannel: "WEBSITE", deletedAt: null, ...o });
const tp = (status, paymentStatus = "UNPAID", o = {}) => ({ id: "t1", status, paymentStatus, importSource: "Daraz", creationChannel: "CSV_IMPORT", deletedAt: null, ...o });

// ---------------------------------------------------------------------------------------------------------- kind / hrefs
test("kind, and ONE edit page for both kinds (11EK)", () => {
  assert.equal(orderKind(web("PENDING")), "WEBSITE");
  assert.equal(orderKind(tp("PENDING")), "THIRD_PARTY");
  assert.equal(orderKind({ creationChannel: "THIRD_PARTY" }), "THIRD_PARTY");
  assert.equal(orderKind(null), "WEBSITE");
  // 11EK: one unified edit screen; the old per-kind edit routes only redirect to it
  assert.equal(orderEditHref(web("PENDING")), "/admin/sales/orders/w1/edit");
  assert.equal(orderEditHref(tp("PENDING")), "/admin/sales/orders/t1/edit");
  assert.equal(orderViewHref({ id: "x" }), "/admin/sales/orders/x");
});

// ---------------------------------------------------------------------------------------------------------- row actions
test("row actions: a full-permission user sees edit/status/delete only where the state allows", () => {
  const a = accessOf(...ALL);
  assert.deepEqual(rowActions(web("PENDING"), a), { view: true, edit: true, updateStatus: true, updatePayment: true, exportCsv: true, courier: true, delete: false, restore: false });
  assert.deepEqual(rowActions(web("CANCELLED"), a), { view: true, edit: true, updateStatus: true, updatePayment: true, exportCsv: true, courier: true, delete: true, restore: false });
  assert.equal(rowActions(tp("PENDING"), a).delete, true);
  assert.equal(rowActions(tp("PENDING", "PAID"), a).delete, false);
  assert.equal(rowActions(tp("SHIPPED"), a).delete, false);
});
test("row actions: a deleted order is read-only; only Restore (with orders.restore) is offered", () => {
  const gone = web("CANCELLED", "UNPAID", { deletedAt: "2026-11-01T00:00:00Z" });
  assert.deepEqual(rowActions(gone, accessOf(...ALL)), { view: true, edit: false, updateStatus: false, updatePayment: false, exportCsv: false, courier: false, delete: false, restore: true });
  assert.equal(rowActions(gone, accessOf("orders.view", "orders.delete")).restore, false);
});
test("row actions: each action follows its own permission", () => {
  assert.equal(rowActions(web("CANCELLED"), accessOf("orders.view")).edit, false);
  assert.equal(rowActions(web("CANCELLED"), accessOf("orders.view")).delete, false);
  assert.equal(rowActions(web("CANCELLED"), accessOf("orders.view")).updateStatus, false);
  assert.equal(rowActions(web("CANCELLED"), accessOf("orders.view", "orders.update")).edit, true);
  assert.equal(rowActions(web("CANCELLED"), accessOf("orders.view", "orders.cancel")).updateStatus, true);
  assert.equal(rowActions(web("CANCELLED"), accessOf("orders.view", "orders.delete")).delete, true);
  assert.equal(rowActions(web("CANCELLED"), accessOf("orders.update")).view, false);
});
test("deleteAllowedByState mirrors the server rule", () => {
  assert.equal(deleteAllowedByState(web("CANCELLED")), true);
  assert.equal(deleteAllowedByState(web("PENDING")), false);
  assert.equal(deleteAllowedByState(tp("CANCELLED", "PAID")), true);
  assert.equal(deleteAllowedByState(tp("PENDING")), true);
  assert.equal(deleteAllowedByState(tp("PENDING", "PARTIALLY_PAID")), false);
  assert.equal(deleteAllowedByState(web("CANCELLED", "UNPAID", { deletedAt: "x" })), false);
});

// ------------------------------------------------------------------------------------------------------ bulk menu state
test("bulk menu: hidden without orders.bulk_update, per-action permission, and when no selected order qualifies", () => {
  const rows = [web("PENDING"), web("CONFIRMED")];
  const full = bulkMenuState(rows, accessOf(...ALL), grant(...ALL));
  assert.deepEqual(full.statusTargets, ["CONFIRMED", "PROCESSING", "CANCELLED"]);
  assert.equal(full.markPaid, true);
  assert.equal(full.edit, true);
  assert.equal(full.exportCsv, true);
  assert.equal(full.delete, false); // none cancelled
  assert.equal(full.restore, false); // nothing in the trash

  const noBulk = ALL.filter((k) => k !== "orders.bulk_update");
  const off = bulkMenuState(rows, accessOf(...noBulk), grant(...noBulk));
  assert.deepEqual(off.statusTargets, []);
  assert.equal(off.markPaid || off.edit || off.exportCsv || off.delete || off.courier || off.assignPlatform, false);

  const noCancel = ALL.filter((k) => k !== "orders.cancel");
  assert.deepEqual(bulkMenuState(rows, accessOf(...noCancel), grant(...noCancel)).statusTargets, ["CONFIRMED", "PROCESSING"]);

  const noEdit = ALL.filter((k) => k !== "orders.update" && k !== "orders.edit_pricing");
  const m = bulkMenuState(rows, accessOf(...noEdit), grant(...noEdit));
  assert.equal(m.edit, false);
  assert.equal(m.assignPlatform, false);
});
test("bulk menu: delete and restore need the state AND the permission; paid needs an unpaid, non-cancelled order", () => {
  const cancelledSel = [web("CANCELLED"), tp("PENDING")];
  const m = bulkMenuState(cancelledSel, accessOf(...ALL), grant(...ALL));
  assert.equal(m.delete, true);
  assert.equal(m.markPaid, true); // the third-party pending one is unpaid
  const noDel = ALL.filter((k) => k !== "orders.delete");
  assert.equal(bulkMenuState(cancelledSel, accessOf(...noDel), grant(...noDel)).delete, false);
  const trash = [web("CANCELLED", "UNPAID", { deletedAt: "x" })];
  const t = bulkMenuState(trash, accessOf(...ALL), grant(...ALL));
  assert.equal(t.restore, true);
  assert.equal(t.edit, false);
  assert.equal(t.delete, false);
  assert.equal(bulkMenuState([web("SHIPPED", "PAID")], accessOf(...ALL), grant(...ALL)).markPaid, false);
  assert.equal(bulkMenuState([web("CANCELLED", "UNPAID")], accessOf(...ALL), grant(...ALL)).markPaid, false);
});
test("bulk menu: finished orders offer no status moves (reopen is a single-order action)", () => {
  for (const s of ["COMPLETED", "CANCELLED", "RETURNED", "REFUNDED", "FAILED_DELIVERY"]) {
    assert.deepEqual(bulkMenuState([web(s)], accessOf(...ALL), grant(...ALL)).statusTargets, [], s);
  }
});
test("bulk status tables are complete and consistent", () => {
  for (const t of BULK_STATUS_TARGETS) {
    assert.ok(BULK_STATUS_LABEL[t] && BULK_STATUS_NOTE[t] && BULK_STATUS_PERMISSION[t] && BULK_FROM[t].length, t);
  }
  assert.ok(!BULK_STATUS_TARGETS.includes("PENDING"));
  assert.deepEqual([...BULK_STATUS_DESTRUCTIVE].sort(), ["CANCELLED", "FAILED_DELIVERY", "REFUNDED", "RETURNED"]);
  assert.equal(bulkStatusApplies("SHIPPED", "COMPLETED"), true);
  assert.equal(bulkStatusApplies("PENDING", "SHIPPED"), false);
  assert.equal(bulkStatusApplies(null, "SHIPPED"), false);
});

// ------------------------------------------------------------------------------------------------------------- bulk edit
test("bulk edit builder: only filled fields, trimmed; ranges and plain text enforced", () => {
  assert.deepEqual(buildBulkEditChanges({ sourcePlatform: "FACEBOOK" }), { changes: { sourcePlatform: "FACEBOOK" }, problems: [] });
  assert.deepEqual(buildBulkEditChanges({ deliveryCharge: 60, discountAmount: 0, externalStatus: "  Delivered   ok " }).changes,
    { deliveryCharge: 60, discountAmount: 0, externalStatus: "Delivered ok" });
  assert.deepEqual(buildBulkEditChanges({ deliveryCharge: null, paymentMethod: "   " }).problems, ["Fill in at least one field to change"]);
  assert.ok(buildBulkEditChanges({ deliveryCharge: -1 }).problems.length);
  assert.ok(buildBulkEditChanges({ discountAmount: 1.234 }).problems.length);
  assert.ok(buildBulkEditChanges({ sourcePlatform: "MYSPACE" }).problems.length);
  assert.ok(buildBulkEditChanges({ externalStatus: "x".repeat(61) }).problems.length);
});

// ------------------------------------------------------------------------------------------------------------ wiring
test("endpoints and service call the 11EG routes", () => {
  const e = src("lib/endpoints.ts");
  for (const r of ["payment-status", "edit", "delete", "restore", "export"]) assert.ok(e.includes(`/v1/orders/bulk/${r}`), r);
  const s = src("services/bulkService.ts");
  assert.match(s, /responseType: "blob"/);
  assert.match(s, /x-orders-exported/);
});
test("the courier option is a placeholder: no service call, every option disabled", () => {
  const c = src("app/admin/sales/_components/OrderComp/CourierPlaceholderModal.tsx");
  assert.match(c, /Pathao/); assert.match(c, /RedX/); assert.match(c, /Steadfast/);
  assert.match(c, /Radio\.Group disabled/);
  assert.doesNotMatch(c, /clientApi|axios|services\/|useMutation|fetch\(/);
  const idx = src("app/admin/sales/_components/OrderComp/index.tsx");
  assert.match(idx, /Assign courier \(coming soon\)/);
});
test("the order list uses the menu state, a platform filter, and no longer limits selection to advanceable rows", () => {
  const idx = src("app/admin/sales/_components/OrderComp/index.tsx");
  assert.match(idx, /bulkMenuState\(chosen, access, hasPermission\)/);
  assert.match(idx, /platform: filters\.platform/);
  assert.doesNotMatch(idx, /canAdvanceInBulk/);
  assert.match(idx, /destructive: BULK_STATUS_DESTRUCTIVE\.includes/);
  assert.match(idx, /kind: "delete"/);
  const f = src("app/admin/sales/_components/OrderComp/OrderFilters.tsx");
  assert.match(f, /useOrderPlatforms/);
});
test("every write path goes through the review modal (dry run first)", () => {
  const idx = src("app/admin/sales/_components/OrderComp/index.tsx");
  for (const fn of ["bulkOrderStatus", "bulkOrderPayment", "bulkOrderDelete", "bulkOrderEdit"]) assert.match(idx, new RegExp(`${fn}\\(\\s*selectedIds`), fn); // 12CF: tolerant of prettier line breaks
  assert.match(idx, /preview=\{\(\) => reviewProps\.run\(true\)\}/);
  const d = src("app/admin/sales/_components/OrderComp/DeletedOrdersComp.tsx");
  assert.match(d, /bulkOrderRestore\(selectedIds, true\)/);
  assert.match(d, /canBulkRestore = canRestore && hasPermission\("orders\.bulk_update"\)/);
});
test("a website order's platform is locked on the unified edit screen (rule R1, 11EK)", () => {
  const f = src("app/admin/sales/_components/OrderForm/OrderForm.tsx");
  assert.match(f, /editPlatformChoices\(subject\)/);
  assert.match(f, /disabled=\{choices\.locked \|\| saving\}/);
});
