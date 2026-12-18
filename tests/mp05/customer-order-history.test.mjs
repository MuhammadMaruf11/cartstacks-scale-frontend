// Mini Phase 05 - Customer Order History (frontend). Run with: node --test tests/mp05/customer-order-history.test.mjs
// (or: npx tsx --test tests/mp05/customer-order-history.test.mjs, like the other suites)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  customerOrdersHref, orderCountLabel, deliveryOutcome, failedDeliveryNote, matchedByLabel, identityExplanation,
  buildHistoryParams, parseHistoryQuery, historyQueryString, hasActiveFilters, EMPTY_HISTORY_FILTERS,
  HISTORY_DEFAULT_PAGE_SIZE, HISTORY_PAGE_SIZES,
} from "../../src/lib/customerOrderHistory.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const get = (obj) => (k) => obj[k];

test("the count label is '1 Order' / 'N Orders' and never negative or fractional", () => {
  assert.equal(orderCountLabel(4), "4 Orders");
  assert.equal(orderCountLabel(1), "1 Order");
  assert.equal(orderCountLabel(0), "0 Orders");
  assert.equal(orderCountLabel(-3), "0 Orders");
  assert.equal(orderCountLabel(NaN), "0 Orders");
  assert.equal(orderCountLabel(2.9), "2 Orders");
});

test("the history link is anchored on the ORDER id (no phone number or name in the URL)", () => {
  assert.equal(customerOrdersHref("abc-123"), "/admin/sales/orders/abc-123/customer-orders");
  assert.equal(customerOrdersHref("a/b?x=1"), "/admin/sales/orders/a%2Fb%3Fx%3D1/customer-orders", "an id can never break out of the path");
});

test("Delivered (COMPLETED) and Failed Delivery are the two highlighted outcomes; nothing else is", () => {
  assert.equal(deliveryOutcome("COMPLETED"), "DELIVERED");
  assert.equal(deliveryOutcome("FAILED_DELIVERY"), "FAILED_DELIVERY");
  for (const s of ["PENDING", "CONFIRMED", "PROCESSING", "READY_TO_SHIP", "SHIPPED", "CANCELLED", "RETURNED", "REFUNDED", null, undefined, ""]) {
    assert.equal(deliveryOutcome(s), null, String(s));
  }
});

test("failed-delivery parcel progress is only described for Failed Delivery orders", () => {
  assert.equal(failedDeliveryNote("FAILED_DELIVERY", "PENDING"), "Parcel return pending");
  assert.equal(failedDeliveryNote("FAILED_DELIVERY", "RECEIVED"), "Parcel received back");
  assert.equal(failedDeliveryNote("FAILED_DELIVERY", null), null);
  assert.equal(failedDeliveryNote("COMPLETED", "PENDING"), null);
});

test("match labels and the identity sentence never claim the NAME is used", () => {
  assert.equal(matchedByLabel("ACCOUNT_AND_PHONE"), "Account + phone");
  assert.equal(matchedByLabel("PHONE"), "Phone");
  assert.equal(matchedByLabel("ACCOUNT"), "Account");
  assert.equal(matchedByLabel("THIS_ORDER_ONLY"), "This order");
  for (const basis of ["ACCOUNT_AND_PHONE", "ACCOUNT", "PHONE", "NONE"]) {
    const t = identityExplanation({ basis, phoneUsable: true });
    assert.ok(t.length > 20, basis);
    assert.ok(!/\bname\b/i.test(t), `explanation for ${basis} must not mention matching by name`);
  }
  assert.equal(identityExplanation(undefined), "");
});

test("request params: empty filters are dropped, values trimmed, page size bounded, page >= 1", () => {
  assert.deepEqual(buildHistoryParams(EMPTY_HISTORY_FILTERS, 1, 10), { page: 1, limit: 10, sortBy: "createdAt", sortOrder: "desc" });
  const p = buildHistoryParams(
    { search: "  ORD-7 ", status: "FAILED_DELIVERY", paymentStatus: "UNPAID", dateFrom: "2026-01-01", dateTo: "2026-02-01", match: "phone", sortBy: "total", sortOrder: "asc" },
    3, 50,
  );
  assert.deepEqual(p, { page: 3, limit: 50, sortBy: "total", sortOrder: "asc", search: "ORD-7", status: "FAILED_DELIVERY", paymentStatus: "UNPAID", dateFrom: "2026-01-01", dateTo: "2026-02-01", match: "phone" });
  assert.equal(buildHistoryParams(EMPTY_HISTORY_FILTERS, 0, 7).page, 1);
  assert.equal(buildHistoryParams(EMPTY_HISTORY_FILTERS, -4, 100000).limit, HISTORY_DEFAULT_PAGE_SIZE);
  assert.ok(HISTORY_PAGE_SIZES.every((n) => n <= 100));
});

test("URL state round-trips, and anything invalid in the URL is ignored (never forwarded to the server)", () => {
  const f = { search: "ORD-7", status: "COMPLETED", paymentStatus: "PAID", dateFrom: "2026-01-01", dateTo: "2026-02-01", match: "account", sortBy: "total", sortOrder: "asc" };
  const qs = historyQueryString(f, 2, 20);
  const back = parseHistoryQuery((k) => new URLSearchParams(qs).get(k));
  assert.deepEqual(back, { filters: f, page: 2, pageSize: 20 });
  assert.equal(historyQueryString(EMPTY_HISTORY_FILTERS, 1, HISTORY_DEFAULT_PAGE_SIZE), "", "the default view keeps a clean URL");

  const evil = parseHistoryQuery(get({ status: "COMPLETED;DROP", paymentStatus: "x", dateFrom: "yesterday", dateTo: "2026-13-99x", match: "name", sortBy: "customerName", sortOrder: "sideways", page: "-4", pageSize: "100000", search: "x".repeat(500) }));
  assert.equal(evil.filters.status, undefined);
  assert.equal(evil.filters.paymentStatus, undefined);
  assert.equal(evil.filters.dateFrom, undefined);
  assert.equal(evil.filters.dateTo, undefined);
  assert.equal(evil.filters.match, undefined);
  assert.equal(evil.filters.sortBy, "createdAt");
  assert.equal(evil.filters.sortOrder, "desc");
  assert.equal(evil.page, 1);
  assert.equal(evil.pageSize, HISTORY_DEFAULT_PAGE_SIZE);
  assert.equal(evil.filters.search.length, 100);
  // repeated ?status=a&status=b -> the first value only
  assert.equal(parseHistoryQuery(get({ status: ["FAILED_DELIVERY", "COMPLETED"] })).filters.status, "FAILED_DELIVERY");
});

test("hasActiveFilters drives Reset / empty-state wording", () => {
  assert.equal(hasActiveFilters(EMPTY_HISTORY_FILTERS), false);
  assert.equal(hasActiveFilters({ ...EMPTY_HISTORY_FILTERS, search: "  " }), false);
  for (const p of [{ search: "a" }, { status: "COMPLETED" }, { paymentStatus: "PAID" }, { dateFrom: "2026-01-01" }, { dateTo: "2026-01-01" }, { match: "phone" }]) {
    assert.equal(hasActiveFilters({ ...EMPTY_HISTORY_FILTERS, ...p }), true, JSON.stringify(p));
  }
});

// ---- wiring in the real source files -----------------------------------------------------------------------------------------
test("Order Details: the 'Orders' row in Customer Information links to the history, only fetched when orders.view is held", () => {
  const src = read("src/app/admin/sales/orders/[id]/page.tsx");
  assert.match(src, /label="Orders"/);
  assert.match(src, /href=\{customerOrdersHref\(order\.id\)\}/);
  assert.match(src, /orderCountLabel\(customerSummary\.data\.totals\.orders\)/);
  assert.match(src, /useCustomerOrderSummary\(id, \{ enabled: !accessLoading && canView \}\)/);
  // the hook is called before the first early return (rules of hooks)
  assert.ok(src.indexOf("useCustomerOrderSummary(") < src.indexOf("if (!accessLoading && !canView)"));
});

test("History page: permission gate, server-side filters + pagination, all required columns, Delivered / Failed Delivery highlighted", () => {
  const src = read("src/app/admin/sales/orders/[id]/customer-orders/page.tsx");
  assert.match(src, /useOrderAccess\(\)/);
  assert.match(src, /if \(!accessLoading && !canView\)/);
  assert.match(src, /enabled: !accessLoading && canView/);
  for (const col of ["Order ID", "Date", "Amount", "Payment", "Order / Delivery status"]) assert.ok(src.includes(`title: "${col}"`), col);
  assert.match(src, /deliveryOutcome\(/);
  assert.match(src, /failedDeliveryNote\(/);
  assert.match(src, /Failed delivery/);
  assert.match(src, /Delivered/);
  assert.match(src, /pagination=\{\{/);
  assert.match(src, /pageSizeOptions/);
  // reuses the unified Order Management building blocks (same status / payment maps and tag colours as All Orders)
  assert.match(src, /orderStatusMap/);
  assert.match(src, /STATUS_TAG_COLOR/);
  assert.match(src, /PAYMENT_TAG_COLOR/);
  assert.match(src, /admin-page-header/);
  // never filters or matches on the customer name client-side: all of it is server-side
  assert.ok(!/\.filter\(/.test(src.replace(/Object\.keys\([^)]*\)\.map|\.filter\(Boolean\)/g, "")), "no client-side filtering of the rows");
});

test("service + endpoints point at the order-anchored read-only routes; no phone number is ever put in a URL", () => {
  const ep = read("src/lib/endpoints.ts");
  assert.match(ep, /customerSummary: \(id: string\) => `\/v1\/orders\/\$\{id\}\/customer-summary`/);
  assert.match(ep, /customerOrders: \(id: string\) => `\/v1\/orders\/\$\{id\}\/customer-orders`/);
  const svc = read("src/services/ordersService.ts");
  assert.match(svc, /getCustomerSummary/);
  assert.match(svc, /getCustomerOrders: async \(id: string, params/);
  const hooks = read("src/hooks/useOrders.ts");
  // keys start with ["orders", id] so existing order mutations (which invalidate ["orders"]) refresh the count and history
  assert.match(hooks, /queryKey: \["orders", id, "customer-summary"\]/);
  assert.match(hooks, /queryKey: \["orders", id, "customer-orders", params\]/);
});

// ---- AUDIT FIX: exact totals; truncation is only about the detail list ------------------------------------------------------
import { truncationNote } from "../../src/lib/customerOrderHistory.ts";

test("truncationNote: silent for a normal customer; for >5,000 orders it states the exact total and that the list is limited", () => {
  const totals = (orders) => ({ orders, delivered: 0, failedDelivery: 0, cancelled: 0, returned: 0, refunded: 0, inProgress: 0 });
  assert.equal(truncationNote(undefined), null);
  assert.equal(truncationNote({ truncated: false, historyLimit: 5000, totals: totals(4) }), null);
  assert.equal(truncationNote({ truncated: true, historyLimit: 5000, totals: totals(5900) }), "Detailed list shows the latest 5,000 of 5,900 orders");
  assert.equal(truncationNote({ truncated: true, totals: totals(12000) }), "Detailed list shows the latest 5,000 of 12,000 orders", "falls back to the server default");
});

test("the count on Order Details is the server's exact total and is flagged when the list is truncated", () => {
  const src = read("src/app/admin/sales/orders/[id]/page.tsx");
  assert.match(src, /orderCountLabel\(customerSummary\.data\.totals\.orders\)/, "count = summary.totals.orders (exact aggregate), never rows.length");
  assert.match(src, /truncationNote\(customerSummary\.data\)/);
  const page = read("src/app/admin/sales/orders/[id]/customer-orders/page.tsx");
  assert.match(page, /truncationNote\(summary\)/);
  assert.match(page, /totals above are exact/);
  assert.ok(!/rows\.length|data\.length/.test(src.slice(src.indexOf('label="Orders"'), src.indexOf('label="Orders"') + 2500)), "the count is not derived from a loaded list");
});
