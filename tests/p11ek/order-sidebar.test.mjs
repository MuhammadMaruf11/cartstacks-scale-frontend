// PHASE 11EK audit fixes: simplified Order Management sidebar, Create Order visibility (orders.create OR orders.import),
// legacy per-status URLs, and the SKU filter plumbing of All Orders.
// Run with: node --experimental-strip-types --test tests/p11ek/order-sidebar.test.mjs   (or: npx tsx --test ...)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { filterSidebarByPermission, isSidebarEntryVisible } from "../../src/app/admin/_components/constant/sidebarPermissions.ts";
import { legacyStatusRedirect, parseStatusParam, LEGACY_STATUS_SEGMENTS, ORDER_STATUS_FILTER_VALUES, ALL_ORDERS_PATH } from "../../src/lib/orderStatusRoutes.ts";
import { deriveOrderAccess } from "../../src/lib/orderAccess.ts";

const read = (rel) => readFileSync(new URL(`../../${rel}`, import.meta.url), "utf8");
const has = (...keys) => (k) => keys.includes(k);

// Parse the real sidebar data (the .tsx has JSX icons, so read the Order Management children out of the source text).
const src = read("src/app/admin/_components/constant/adminSidebarData.tsx");
const block = src.slice(src.indexOf('name: "Order Management"'), src.indexOf("// --- Customers & Reports"));
const childrenSrc = block.slice(block.indexOf("children: ["));
const entries = [...childrenSrc.matchAll(/\{\s*name: "([^"]+)",\s*path: "([^"]+)"(?:,\s*permission: "([^"]+)")?(?:,\s*anyPermission: \[([^\]]*)\])?/g)].map((m) => ({
  name: m[1],
  path: m[2],
  ...(m[3] ? { permission: m[3] } : {}),
  ...(m[4] ? { anyPermission: [...m[4].matchAll(/"([^"]+)"/g)].map((x) => x[1]) } : {}),
}));
const group = { name: "Order Management", path: "/admin/sales", children: entries };
const visibleNames = (...keys) => (filterSidebarByPermission([group], has(...keys))[0]?.children ?? []).map((c) => c.name);

test("S1: Order Management lists exactly All Orders, Create Order, Bulk CSV Orders, Historical Order Import (08B), Order Offloading, Invoices", () => {
  assert.deepEqual(entries.map((e) => e.name), ["All Orders", "Create Order", "Bulk CSV Orders", "Historical Order Import", "Order Offloading", "Invoices"]);
});

test("S2: no per-status entry is left in the sidebar (they are filters of All Orders)", () => {
  for (const seg of Object.keys(LEGACY_STATUS_SEGMENTS)) {
    assert.ok(!block.includes(`/admin/sales/orders/${seg}"`), seg);
  }
  for (const label of ["Pending", "Confirmed", "Processing", "Ready to Ship", "Shipped", "Delivered", "Cancelled", "Failed Delivery", "Returns", "Refunds"]) {
    assert.ok(!entries.some((e) => e.name.includes(label)), label);
  }
});

test("S3: every order status is selectable in the All Orders status filter, and every old URL maps to one", () => {
  const statusMap = read("src/app/admin/sales/_components/types/orderStatusMap.ts");
  for (const st of ORDER_STATUS_FILTER_VALUES) assert.match(statusMap, new RegExp(`${st}: "`), st);
  assert.deepEqual(Object.values(LEGACY_STATUS_SEGMENTS).sort(), [...ORDER_STATUS_FILTER_VALUES].sort());
});

// ---- Create Order visibility (regression: it used to need orders.create only, while the page allows create OR import)
test("C1: orders.create alone sees Create Order", () => {
  assert.ok(visibleNames("orders.view", "orders.create").includes("Create Order"));
  assert.ok(visibleNames("orders.create").includes("Create Order"));
});

test("C2: orders.import alone sees Create Order (and Bulk CSV Orders)", () => {
  const n = visibleNames("orders.import");
  assert.ok(n.includes("Create Order"));
  assert.ok(n.includes("Bulk CSV Orders"));
});

test("C3: neither key hides Create Order; Create Order never depends on orders.view", () => {
  assert.ok(!visibleNames("orders.view").includes("Create Order"));
  assert.ok(!visibleNames("orders.update", "orders.process").includes("Create Order"));
});

test("C4: the sidebar rule equals the page rule (canCreate || canImport) for every combination", () => {
  const entry = entries.find((e) => e.name === "Create Order");
  for (const keys of [[], ["orders.create"], ["orders.import"], ["orders.create", "orders.import"], ["orders.view"]]) {
    const a = deriveOrderAccess(has(...keys));
    assert.equal(isSidebarEntryVisible(entry, has(...keys)), a.canCreate || a.canImport, keys.join(","));
  }
  assert.match(read("src/app/admin/sales/orders/create/page.tsx"), /!canCreate && !canImport/);
});

test("C5: the single-key `permission` rule and entries without a rule behave as before", () => {
  assert.equal(isSidebarEntryVisible({ permission: "orders.view" }, has()), false);
  assert.equal(isSidebarEntryVisible({ permission: "orders.view" }, has("orders.view")), true);
  assert.equal(isSidebarEntryVisible({}, has()), true);
  // 12C-A-F3: Invoices now carries its own rule (invoices.view); it used to be visible to everyone
  assert.ok(!visibleNames().includes("Invoices"));
  assert.ok(visibleNames("invoices.view").includes("Invoices"));
  assert.ok(visibleNames("orders.view").includes("All Orders"));
  assert.ok(!visibleNames("orders.create").includes("All Orders"));
  assert.ok(!visibleNames("orders.view").includes("Order Offloading"));
  assert.ok(visibleNames("orders.offload").includes("Order Offloading"));
});

test("C6: a group left with no visible child is still hidden", () => {
  assert.deepEqual(filterSidebarByPermission([{ name: "G", path: "/g", children: [{ name: "x", path: "/x", anyPermission: ["a", "b"] }] }], has()), []);
});

// ---- legacy URLs
test("L1: each old per-status URL redirects to All Orders with that status; unknown goes to plain All Orders", () => {
  assert.equal(legacyStatusRedirect("pending"), `${ALL_ORDERS_PATH}?status=PENDING`);
  assert.equal(legacyStatusRedirect("ready-to-ship"), `${ALL_ORDERS_PATH}?status=READY_TO_SHIP`);
  assert.equal(legacyStatusRedirect("completed"), `${ALL_ORDERS_PATH}?status=COMPLETED`);
  assert.equal(legacyStatusRedirect("returns"), `${ALL_ORDERS_PATH}?status=RETURNED`);
  assert.equal(legacyStatusRedirect("refunds"), `${ALL_ORDERS_PATH}?status=REFUNDED`);
  assert.equal(legacyStatusRedirect("nope"), ALL_ORDERS_PATH);
  assert.equal(legacyStatusRedirect("__proto__"), ALL_ORDERS_PATH);
});

test("L2: every old route folder still exists and only redirects (no leftover list component, no data fetching)", () => {
  for (const seg of Object.keys(LEGACY_STATUS_SEGMENTS)) {
    const page = read(`src/app/admin/sales/orders/${seg}/page.tsx`);
    assert.match(page, new RegExp(`redirect\\(legacyStatusRedirect\\("${seg}"\\)\\)`), seg);
    assert.doesNotMatch(page, /OrderComp/, seg);
  }
  const left = readdirSync(new URL("../../src/app/admin/sales/_components/OrderComp", import.meta.url));
  for (const f of ["PendingOrderComp.tsx", "ShippedOrderComp.tsx", "RefundOrderComp.tsx"]) assert.ok(!left.includes(f), f);
});

test("L3: ?status= keeps only a real status; junk shows every order", () => {
  assert.equal(parseStatusParam("SHIPPED"), "SHIPPED");
  assert.equal(parseStatusParam(["CANCELLED", "X"]), "CANCELLED");
  assert.equal(parseStatusParam("shipped"), undefined);
  assert.equal(parseStatusParam("DROP TABLE"), undefined);
  assert.equal(parseStatusParam(undefined), undefined);
});

test("L4: All Orders applies ?status= as the initial filter (still changeable / resettable) and re-applies it on a new link", () => {
  const page = read("src/app/admin/sales/orders/page.tsx");
  assert.match(page, /parseStatusParam\(status\)/);
  assert.match(page, /key=\{initialStatus \?\? "all"\}/);
  assert.match(page, /initialStatus=\{initialStatus\}/);
  const comp = read("src/app/admin/sales/_components/OrderComp/index.tsx");
  assert.match(comp, /initialStatus \? \{ \.\.\.EMPTY, status: initialStatus \} : EMPTY/);
});

// ---- SKU filter plumbing
test("K1: the SKU filter is an input of the All Orders filters and is sent to the list AND to the CSV export filter", () => {
  assert.match(read("src/app/admin/sales/_components/OrderComp/OrderFilters.tsx"), /Filter by SKU/);
  const comp = read("src/app/admin/sales/_components/OrderComp/index.tsx");
  assert.equal((comp.match(/sku: debouncedSku\.trim\(\) \|\| undefined/g) ?? []).length, 2); // list query + export filter
  assert.match(read("src/hooks/useOrders.ts"), /sku\?: string/);
  assert.match(read("src/services/ordersService.ts"), /sku\?: string/);
  assert.match(read("src/services/bulkService.ts"), /sku\?: string/);
});
