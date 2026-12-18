// MINI PHASE 00G frontend tests. Run: node --test tests/mp00g/override-fe.test.mjs   (Node 22+, types stripped natively)
// [BEHAVIOUR] pure helpers are executed. [SOURCE-CONTRACT] pages/hooks are read in a layout-independent form.
// There is NO rendered-browser / type-check / build here (antd and next are not installed offline).
import test from "node:test";
import assert from "node:assert/strict";
import { norm, stripComments, readSrc } from "../_lib/source.mjs";
import {
  readOverrideState, shouldQueryOverride, canShowOverrideAction, overrideEditUnlocked, confirmCopy, unlockedMessage,
  invoiceUnchangedWarning, overrideHistoryLabel, invoiceKeptLine,
} from "../../src/lib/processingOverride.ts";
import { itemsEditBlocker } from "../../src/lib/orderForm.ts";

const st = (o = {}) => readOverrideState({ orderId: "o1", status: "CONFIRMED", canOverride: true, editUnlocked: false, unlockedAt: null, unlockedFromStatus: null, ...o });
const src = (p) => norm(stripComments(readSrc(p)));

// ---------------------------------------------------------------- visibility
test("[BEHAVIOUR] Super Admin sees the action only when the server says canOverride", () => {
  assert.equal(canShowOverrideAction({ tokenRole: "SUPER_ADMIN", state: st(), orderDeleted: false }), true);
  assert.equal(canShowOverrideAction({ tokenRole: "SUPER_ADMIN", state: st({ canOverride: false }), orderDeleted: false }), false);
  assert.equal(canShowOverrideAction({ tokenRole: "SUPER_ADMIN", state: null, orderDeleted: false }), false);
  assert.equal(canShowOverrideAction({ tokenRole: "SUPER_ADMIN", state: st(), orderDeleted: true }), false);
});
test("[BEHAVIOUR] normal Admin / Staff / unknown never see the action and never query the endpoint", () => {
  for (const role of ["ADMIN", "STAFF", "CUSTOMER", null, undefined, ""]) {
    assert.equal(canShowOverrideAction({ tokenRole: role, state: st(), orderDeleted: false }), false, String(role));
    assert.equal(shouldQueryOverride({ tokenRole: role, orderDeleted: false, canView: true }), false, String(role));
  }
  assert.equal(shouldQueryOverride({ tokenRole: "SUPER_ADMIN", orderDeleted: false, canView: true }), true);
  assert.equal(shouldQueryOverride({ tokenRole: "SUPER_ADMIN", orderDeleted: true, canView: true }), false);
  assert.equal(shouldQueryOverride({ tokenRole: "SUPER_ADMIN", orderDeleted: false, canView: false }), false);
});
test("[BEHAVIOUR] an order already in PROCESSING gets no override action", () => {
  assert.equal(canShowOverrideAction({ tokenRole: "SUPER_ADMIN", state: st({ status: "PROCESSING", canOverride: false }), orderDeleted: false }), false);
  assert.equal(canShowOverrideAction({ tokenRole: "SUPER_ADMIN", state: st({ status: "PROCESSING", canOverride: true }), orderDeleted: false }), false);
});
test("[BEHAVIOUR] readOverrideState tolerates an envelope and rejects junk", () => {
  assert.equal(readOverrideState({ data: { status: "CANCELLED", canOverride: true } }).status, "CANCELLED");
  assert.equal(readOverrideState(null), null);
  assert.equal(readOverrideState({}), null);
  assert.equal(readOverrideState({ status: "PENDING", editUnlocked: "yes" }).editUnlocked, false); // only literal true counts
});

// ---------------------------------------------------------------- edit window authority
test("[BEHAVIOUR] editing is unlocked only by editUnlocked=true from the server on a PROCESSING order", () => {
  const open = st({ status: "PROCESSING", canOverride: false, editUnlocked: true, unlockedAt: "2026-12-01T10:00:00.000Z", unlockedFromStatus: "CANCELLED" });
  assert.equal(overrideEditUnlocked(open, "PROCESSING"), true);
  assert.equal(overrideEditUnlocked(null, "PROCESSING"), false);
  assert.equal(overrideEditUnlocked(st({ status: "PROCESSING", editUnlocked: false }), "PROCESSING"), false);
  // later status change: server reports locked, or the order status moved on -> closed
  assert.equal(overrideEditUnlocked(open, "SHIPPED"), false);
  assert.equal(overrideEditUnlocked(st({ status: "SHIPPED", editUnlocked: true }), "SHIPPED"), false);
});
const base = { kind: "WEBSITE", status: "PROCESSING", paymentStatus: "UNPAID", hasInvoice: true, paymentCount: 0 };
test("[BEHAVIOUR] an ordinary PROCESSING order stays locked (website and third-party invoice rule)", () => {
  assert.match(itemsEditBlocker({ ...base }), /only be changed while it is Pending/);
  assert.match(itemsEditBlocker({ ...base, overrideUnlocked: false }), /only be changed while it is Pending/);
  assert.match(itemsEditBlocker({ ...base, kind: "THIRD_PARTY" }), /invoice has already been issued/);
});
test("[BEHAVIOUR] override window unlocks items for PROCESSING even with an invoice", () => {
  assert.equal(itemsEditBlocker({ ...base, overrideUnlocked: true }), null);
  assert.equal(itemsEditBlocker({ ...base, kind: "THIRD_PARTY", overrideUnlocked: true }), null);
});
test("[BEHAVIOUR] the flag cannot unlock any status other than PROCESSING (later status change closes the window)", () => {
  for (const status of ["CONFIRMED", "READY_TO_SHIP", "SHIPPED", "COMPLETED", "CANCELLED", "RETURNED"]) {
    assert.notEqual(itemsEditBlocker({ ...base, status, overrideUnlocked: true }), null, status);
  }
});
test("[BEHAVIOUR] existing protections remain: payment rule, deleted rule, PENDING rule", () => {
  assert.match(itemsEditBlocker({ ...base, overrideUnlocked: true, paymentStatus: "PAID" }), /payment is already recorded/);
  assert.match(itemsEditBlocker({ ...base, overrideUnlocked: true, paymentCount: 2 }), /payment is already recorded/);
  assert.match(itemsEditBlocker({ ...base, kind: "THIRD_PARTY", overrideUnlocked: true, paymentCount: 1 }), /payment is already recorded/);
  assert.match(itemsEditBlocker({ ...base, overrideUnlocked: true, deleted: true }), /deleted/);
  assert.equal(itemsEditBlocker({ ...base, status: "PENDING", hasInvoice: false }), null);
  assert.match(itemsEditBlocker({ ...base, status: "PENDING" }), /invoice has already been issued/);
  assert.match(itemsEditBlocker({ ...base, status: "SHIPPED", kind: "THIRD_PARTY", hasInvoice: false }), /before the order is shipped/);
});

// ---------------------------------------------------------------- messages
test("[BEHAVIOUR] confirmation, unlock message, invoice warning", () => {
  const c = confirmCopy("CANCELLED", true);
  assert.match(c.description, /from Cancelled to Processing/);
  assert.match(c.description, /invoice is NOT changed/);
  assert.doesNotMatch(confirmCopy("CANCELLED", false).description, /invoice is NOT changed/);
  const m = unlockedMessage(st({ status: "PROCESSING", editUnlocked: true, unlockedAt: "2026-12-01T10:00:00.000Z", unlockedFromStatus: "SHIPPED" }));
  assert.match(m.description, /Super Admin override/);
  assert.match(m.description, /Previous status: Shipped/);
  assert.match(m.description, /Override time:/);
  assert.match(m.description, /Any later status change closes/);
  assert.match(invoiceUnchangedWarning(true, true), /keeps the snapshot/);
  assert.equal(invoiceUnchangedWarning(false, true), null);
  assert.equal(invoiceUnchangedWarning(true, false), null);
});
test("[BEHAVIOUR] history label only for override events", () => {
  assert.equal(overrideHistoryLabel({ type: "STATUS_CHANGED", toStatus: "PROCESSING", metadata: { superAdminOverride: true, previousStatus: "SHIPPED" } }), "Super Admin override");
  assert.equal(overrideHistoryLabel({ type: "ITEMS_EDITED", metadata: { superAdminOverrideEdit: true } }), "Super Admin override edit");
  assert.equal(overrideHistoryLabel({ type: "STATUS_CHANGED", toStatus: "PROCESSING", metadata: {} }), null);
  assert.equal(overrideHistoryLabel({ type: "STATUS_CHANGED", toStatus: "SHIPPED", metadata: { superAdminOverride: true } }), null);
  assert.equal(overrideHistoryLabel(null), null);
  assert.equal(invoiceKeptLine({ metadata: { invoiceKeptUnchanged: true } }), "Issued invoice kept unchanged");
  assert.equal(invoiceKeptLine({ metadata: {} }), null);
});

// ---------------------------------------------------------------- source contract
test("[SOURCE-CONTRACT] endpoint, service and hook wiring (POST, no body, refresh on success)", () => {
  assert.match(src("src/lib/endpoints.ts"), /overrideProcessing: \(id: string\) => `\/v1\/orders\/\$\{id\}\/override\/processing`/);
  const svc = src("src/services/ordersService.ts");
  assert.match(svc, /clientApi\.get\(endpoints\.orders\.overrideProcessing\(id\)\)/);
  assert.match(svc, /clientApi\.post\(endpoints\.orders\.overrideProcessing\(id\)\)/);
  const hooks = src("src/hooks/useOrders.ts");
  assert.match(hooks, /useOverrideToProcessing/);
  assert.match(hooks, /invalidateQueries\(\{ queryKey: \["orders"\] \}\)/); // covers detail, history, audit-events and override-state keys
  assert.match(hooks, /queryKey: \["orders", id, "override-state"\]/);
});
test("[SOURCE-CONTRACT] detail page: gated button, confirmation, banner, invoice warning", () => {
  const p = src("src/app/admin/sales/orders/[id]/page.tsx");
  assert.match(p, /canShowOverrideAction\(\{ tokenRole: tokenRoleHint, state: overrideState, orderDeleted: isDeleted \}\)/);
  assert.match(p, /<Popconfirm title=\{overrideCopy\.title\}/);
  assert.match(p, /onConfirm=\{\(\) => overrideMut\.mutate\(\)\}/);
  assert.match(p, /Move to Processing/);
  assert.match(p, /shouldQueryOverride\(/);
  assert.match(p, /overrideEditUnlocked\(overrideState, String\(order\.status\)\)/);
  assert.match(p, /\{overrideUnlocked && overrideState && \(<Alert/);
  assert.match(p, /overrideInvoiceWarning/);
  // the button is not available through a normal permission hook: no hasPermission-based gate for the override
  assert.doesNotMatch(p, /canShowOverrideAction\([^)]*hasPermission/);
});
test("[SOURCE-CONTRACT] edit form unlocks only from the server state", () => {
  const f = src("src/app/admin/sales/_components/OrderForm/OrderForm.tsx");
  assert.match(f, /overrideEditUnlocked\(readOverrideState\(overrideQ\.data\), String\(order\?\.status \?\? ""\)\)/);
  assert.match(f, /itemsEditBlocker\(\{ \.\.\.subject, deleted: !!order\?\.deletedAt, overrideUnlocked \}\)/);
  assert.match(f, /mode === "edit" && shouldQueryOverride\(/);
});
test("[SOURCE-CONTRACT] history timeline shows the override label and the unchanged-invoice line", () => {
  const t = src("src/app/admin/sales/_components/OrderAuditTimeline.tsx");
  assert.match(t, /overrideHistoryLabel\(ev\)/);
  assert.match(t, /invoiceKeptLine\(ev\)/);
});
test("[SOURCE-CONTRACT] the helper never grants by role other than SUPER_ADMIN", () => {
  const h = src("src/lib/processingOverride.ts");
  assert.match(h, /tokenRole === "SUPER_ADMIN"/);
  assert.doesNotMatch(h, /"ADMIN"|"STAFF"/);
});
