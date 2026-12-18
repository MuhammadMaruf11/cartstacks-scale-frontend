// MINI PHASE 00C (frontend) - Customer order count + Order History visibility.
//   node --experimental-strip-types --test tests/p00c/customer-orders.test.mjs
// [EXECUTED] src/lib/customerOrders.ts runs under node. [SOURCE-LEVEL] the React pages are pinned by reading them (no browser / antd /
// node_modules in the sandbox, so nothing was rendered or clicked).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const H = await import("../../src/lib/customerOrders.ts");
const src = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const LIST = src("src/app/admin/customers/page.tsx");
const DETAIL = src("src/app/admin/customers/[id]/page.tsx");

test("[EXECUTED] initials for the avatar fallback", () => {
  assert.equal(H.customerInitials("Rahim Uddin"), "RU");
  assert.equal(H.customerInitials("  karim "), "K");
  assert.equal(H.customerInitials("Anna Maria Lopez"), "AL");
  assert.equal(H.customerInitials(""), "?");
  assert.equal(H.customerInitials(null), "?");
});

test("[EXECUTED] table sorter -> backend sort params (unknown fields never reach the API)", () => {
  assert.deepEqual(H.sortParamsFromTable("orderCount", "descend"), { sortBy: "orderCount", sortOrder: "desc" });
  assert.deepEqual(H.sortParamsFromTable("name", "ascend"), { sortBy: "name", sortOrder: "asc" });
  assert.deepEqual(H.sortParamsFromTable("orderCount", null), {});
  assert.deepEqual(H.sortParamsFromTable("passwordHash", "ascend"), {});
});

test("[EXECUTED] navigation targets: count -> customer history, row -> Order Details", () => {
  assert.equal(H.customerOrdersHref("abc-1"), "/admin/customers/abc-1#orders");
  assert.equal(H.orderDetailsHref("ord 9"), "/admin/sales/orders/ord%209");
});

test("[EXECUTED] money, courier text and param compaction", () => {
  assert.equal(H.formatTaka(1500), "৳1,500");
  assert.equal(H.formatTaka(undefined), "৳0");
  assert.equal(H.formatTaka("x"), "৳0");
  assert.equal(H.courierLabel(null), "-");
  assert.equal(H.courierLabel({ name: null, consignmentId: null, trackingNumber: null, trackingUrl: null, status: null }), "-");
  assert.equal(H.courierLabel({ name: "Pathao", consignmentId: "C1", trackingNumber: "T9", trackingUrl: null, status: "In transit" }), "Pathao · T9 · In transit");
  assert.equal(H.courierLabel({ name: "Steadfast", consignmentId: "C1", trackingNumber: null, trackingUrl: null, status: null }), "Steadfast · C1");
  assert.deepEqual(H.compactParams({ page: 1, search: "", status: undefined, hasOrders: "true" }), { page: 1, hasOrders: "true" });
});

test("[SOURCE-LEVEL] list: image/avatar, name, phone, email and a clickable order count; sort + filter + pagination wired", () => {
  for (const key of ['title: "Customer"', 'title: "Phone"', 'title: "Email"', 'title: "Orders"']) assert.ok(LIST.includes(key), key);
  assert.match(LIST, /<CustomerAvatar customer=\{r\}/); // 00F: the shared avatar (users.image or initials) replaced the inline Avatar
  assert.match(LIST, /customerOrdersHref\(r\.id\)/);
  assert.match(LIST, /e\.stopPropagation\(\)/, "count click must not also trigger the row click");
  assert.match(LIST, /sorter: true/);
  assert.match(LIST, /extra\?\.action !== "sort"/, "page changes must not be reset by the sort handler");
  assert.match(LIST, /hasOrders/);
  assert.match(LIST, /Input\.Search/);
  assert.match(LIST, /pagination=\{\{/);
  assert.match(LIST, /hasPermission\("orders\.view"\)/);
});

test("[SOURCE-LEVEL] details: Order History section with every required column, pagination, empty state, order navigation, RBAC", () => {
  assert.match(DETAIL, /Order History/);
  assert.match(DETAIL, /id="orders"/, "anchor target of the count link");
  for (const t of ['"Order No"', '"Date"', '"Status"', '"Payment"', '"Total"', '"Paid"', '"Due"', '"Courier"']) assert.ok(DETAIL.includes(`title: ${t}`), t);
  assert.match(DETAIL, /useCustomerOrders\(/);
  assert.match(DETAIL, /orderDetailsHref\(record\.id\)/);
  assert.match(DETAIL, /This customer has not placed any orders yet/);
  assert.match(DETAIL, /pagination=\{\{/);
  assert.match(DETAIL, /enabled: !!customer && canViewOrders/, "no history request without orders.view");
  assert.doesNotMatch(DETAIL, /customer\.orders/, "the profile call no longer carries every order");
});

test("[SOURCE-LEVEL] service/hooks/endpoints hit the new paginated endpoint; no localStorage; scope kept", () => {
  assert.match(src("src/lib/endpoints.ts"), /orders: \(id: string\) => `\/v1\/customers\/\$\{id\}\/orders`/);
  assert.match(src("src/services/customersService.ts"), /getOrders/);
  assert.match(src("src/hooks/useCustomers.ts"), /useCustomerOrders/);
  assert.doesNotMatch(LIST + DETAIL, /localStorage|sessionStorage/);
  assert.doesNotMatch(LIST + DETAIL, /upload|google/i, "no profile-image upload / Google sync (out of scope)");
});
