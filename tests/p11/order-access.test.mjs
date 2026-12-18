// Run with: npx tsx --test tests/p11/order-access.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { deriveOrderAccess, STATUS_CHANGE_KEYS } from "../../src/lib/orderAccess.ts";

const has = (...keys) => (k) => keys.includes(k);

test("a role with no order permission sees nothing and can do nothing", () => {
  const a = deriveOrderAccess(has("products.view"));
  assert.deepEqual(Object.values(a).filter(Boolean), []);
});

test("default Staff (view + process + ship) can view and move orders but NOT create/delete/bulk", () => {
  const a = deriveOrderAccess(has("orders.view", "orders.process", "orders.ship"));
  assert.equal(a.canView, true);
  assert.equal(a.canChangeStatus, true);
  assert.equal(a.canUseUpdateDialog, true);
  assert.equal(a.canCreate, false);
  assert.equal(a.canUpdate, false);
  assert.equal(a.canCancel, false);
  assert.equal(a.canDelete, false);
  assert.equal(a.canBulk, false);
});

test("each action is controlled by its own key", () => {
  assert.equal(deriveOrderAccess(has("orders.create")).canCreate, true);
  assert.equal(deriveOrderAccess(has("orders.update")).canUpdate, true);
  assert.equal(deriveOrderAccess(has("orders.cancel")).canCancel, true);
  assert.equal(deriveOrderAccess(has("orders.delete")).canDelete, true);
  // cancel does not imply delete, delete does not imply cancel
  assert.equal(deriveOrderAccess(has("orders.cancel")).canDelete, false);
  assert.equal(deriveOrderAccess(has("orders.delete")).canCancel, false);
  // view does not imply anything else
  const v = deriveOrderAccess(has("orders.view"));
  assert.equal(v.canView, true);
  assert.equal(v.canUpdate || v.canCreate || v.canDelete || v.canBulk || v.canChangeStatus, false);
});

test("bulk needs orders.bulk_update AND a status permission (mirrors the server)", () => {
  assert.equal(deriveOrderAccess(has("orders.bulk_update")).canBulk, false);
  assert.equal(deriveOrderAccess(has("orders.process")).canBulk, false);
  assert.equal(deriveOrderAccess(has("orders.bulk_update", "orders.process")).canBulk, true);
});

test("Super Admin (every key) gets everything", () => {
  const a = deriveOrderAccess(() => true);
  assert.deepEqual(Object.values(a).every(Boolean), true);
});

test("the sidebar keeps All Orders on orders.view and Bulk CSV on orders.import (11EK: per-status entries are gone)", () => {
  const src = readFileSync(new URL("../../src/app/admin/_components/constant/adminSidebarData.tsx", import.meta.url), "utf8");
  const block = src.slice(src.indexOf('name: "Order Management"'), src.indexOf("// --- Customers & Reports"));
  assert.match(block, /name: "All Orders",\s*path: "\/admin\/sales\/orders",\s*permission: "orders\.view"/); // 12CF: tolerant of prettier line breaks
  assert.match(block, /path: "\/admin\/sales\/orders\/bulk-csv",\s*permission: "orders\.import"/);
  // Create Order uses the same OR rule as its page (see tests/p11ek/order-sidebar.test.mjs), never a single orders.create key
  assert.match(block, /path: "\/admin\/sales\/orders\/create",\s*anyPermission: \["orders\.create", "orders\.import"\]/);
});

test("STATUS_CHANGE_KEYS equals the backend status-route gate", () => {
  assert.deepEqual([...STATUS_CHANGE_KEYS].sort(), ["orders.cancel","orders.deliver","orders.process","orders.refund","orders.return","orders.ship","orders.update"]);
});
