// PHASE 11EB-F - order CRUD screens. Run with: node --test tests/p11eb/order-crud.test.mjs   (Node >= 22.18, or `npx tsx --test`)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as C from "../../src/lib/orderCrud.ts";
import { describeOrderApiError, fieldOfServerProblem } from "../../src/lib/orderCrudError.ts";

const src = (rel) => readFileSync(new URL(`../../src/${rel}`, import.meta.url), "utf8");
const uuid = "123e4567-e89b-42d3-a456-426614174000";

const goodDraft = () => ({
  ...C.emptyThirdPartyDraft(),
  sourceName: "Daraz", externalOrderId: "DZ-1", customerName: "Rahim", customerPhone: "01712345678",
  shippingAddress: "House 1, Dhaka", lines: [{ key: "a", sku: "SKU-1", quantity: 2, unitPrice: 100 }],
  deliveryCharge: 50,
});
const loaded = (over = {}) => ({
  id: "o1", status: "PENDING", paymentStatus: "UNPAID", updatedAt: "2026-11-19T06:50:06.420Z",
  sourcePlatform: "OTHER", sourceName: "Daraz", importSource: "Daraz", externalOrderId: "DZ-1",
  customerName: "Rahim", customerPhone: "01712345678", customerEmail: null, shippingAddress: "House 1, Dhaka",
  shippingAddressSnapshot: null, paymentMethodSnapshot: "bKash", discountAmount: "0", deliveryCharge: "50",
  invoice: null, payments: [],
  items: [{ productVariationId: uuid, productNameSnapshot: "Shirt", skuSnapshot: "SKU-1", quantity: 2, unitPrice: "100" }],
  ...over,
});

test("create draft validates like the server and builds a clean body", () => {
  assert.deepEqual(C.validateThirdPartyDraft(goodDraft(), "create"), []);
  const body = C.buildThirdPartyCreateBody(goodDraft());
  assert.equal(body.sourceName, "Daraz");
  assert.deepEqual(body.items, [{ sku: "SKU-1", quantity: 2, unitPrice: 100 }]);
  assert.equal(body.customerEmail, undefined);
  assert.equal(body.shippingAddressSnapshot, undefined);
  assert.equal(body.total, undefined);
});

test("validation: source name, external id, phone, lines, totals", () => {
  const f = (d) => C.validateThirdPartyDraft(d, "create").map((p) => p.field);
  assert.ok(f({ ...goodDraft(), sourceName: "x" }).includes("sourceName"));
  assert.ok(f({ ...goodDraft(), externalOrderId: " " }).includes("externalOrderId"));
  assert.ok(f({ ...goodDraft(), customerPhone: "12" }).includes("customerPhone"));
  assert.ok(f({ ...goodDraft(), lines: [] }).includes("items"));
  assert.ok(f({ ...goodDraft(), lines: [{ key: "a", sku: "A", quantity: 1.5, unitPrice: 1 }] }).includes("items.0.quantity"));
  assert.ok(f({ ...goodDraft(), lines: [{ key: "a", sku: "A", quantity: 1, unitPrice: 1.005 }] }).includes("items.0.unitPrice"));
  assert.ok(f({ ...goodDraft(), lines: [{ key: "a", sku: "A", productVariationId: uuid, quantity: 1, unitPrice: 1 }] }).includes("items.0.sku"));
  assert.ok(f({ ...goodDraft(), declaredTotal: 999 }).includes("total"));
  assert.ok(!f({ ...goodDraft(), declaredTotal: 250 }).includes("total"));
  assert.ok(f({ ...goodDraft(), discountAmount: 500 }).includes("discountAmount"));
  assert.ok(f({ ...goodDraft(), sourceUrl: "ftp://x.com" }).includes("sourceUrl"));
  assert.ok(f({ ...goodDraft(), sourcePlatform: "BIKUBUY" }).includes("sourcePlatform"));
  const dup = { ...goodDraft(), lines: [{ key: "a", sku: "A", quantity: 1, unitPrice: 1 }, { key: "b", sku: "a", quantity: 1, unitPrice: 1 }] };
  assert.ok(f(dup).includes("items.1.sku"));
});

test("totals are exact cents", () => {
  const t = C.computeDraftTotals([{ quantity: 3, unitPrice: 0.1 }], 0, 0.2);
  assert.deepEqual(t, { subtotal: 0.3, discountAmount: 0, deliveryCharge: 0.2, total: 0.5 });
  assert.equal(C.computeDraftTotals([{ quantity: 1, unitPrice: 10 }], 11, 0), null);
});

test("edit patch: only changed fields, expectedUpdatedAt always sent, identity never sent", () => {
  const o = loaded();
  const d = C.draftFromOrder(o);
  assert.equal(C.buildThirdPartyPatch(o, d, { allowMoney: true }).changed.length, 0);
  assert.equal("expectedUpdatedAt" in C.buildThirdPartyPatch(o, d, { allowMoney: true }).body, false);
  d.customerName = "Karim";
  const r = C.buildThirdPartyPatch(o, d, { allowMoney: true });
  assert.deepEqual(r.changed, ["customerName"]);
  assert.equal(r.body.expectedUpdatedAt, o.updatedAt);
  assert.equal(r.touchesMoney, false);
  for (const k of ["sourceName", "externalOrderId", "status", "paymentStatus", "customerId", "importSource", "items"]) assert.equal(k in r.body, false, k);
});

test("edit patch: money fields only with permission/eligibility, items sent as the whole list", () => {
  const o = loaded();
  const d = C.draftFromOrder(o);
  d.lines[0].quantity = 3;
  d.discountAmount = 10;
  const on = C.buildThirdPartyPatch(o, d, { allowMoney: true });
  assert.equal(on.touchesMoney, true);
  assert.deepEqual(on.body.items, [{ productVariationId: uuid, quantity: 3, unitPrice: 100 }]);
  assert.equal(on.body.discountAmount, 10);
  const off = C.buildThirdPartyPatch(o, d, { allowMoney: false });
  assert.equal(off.changed.length, 0);
  assert.equal("items" in off.body, false);
});

test("saved lines carry a variation id and no sku; validation passes unchanged", () => {
  const d = C.draftFromOrder(loaded());
  assert.equal(d.lines[0].sku, undefined);
  assert.equal(d.lines[0].productVariationId, uuid);
  assert.deepEqual(C.validateThirdPartyDraft(d, "edit", { originalPlatform: "OTHER" }), []);
});

test("an order with no recorded platform keeps it (no accidental change); a legacy value is not blocked", () => {
  const o = loaded({ sourcePlatform: null });
  const d = C.draftFromOrder(o);
  assert.equal(d.sourcePlatform, undefined);
  assert.equal(C.buildThirdPartyPatch(o, d, { allowMoney: true }).changed.length, 0);
  const o2 = loaded({ sourcePlatform: "BIKUBUY" });
  assert.deepEqual(C.validateThirdPartyDraft(C.draftFromOrder(o2), "edit", { originalPlatform: "BIKUBUY" }), []);
});

test("optional fields cannot be blanked (API has no clean clear) and say so; address snapshot clears with {}", () => {
  const o = loaded({ customerEmail: "a@b.com" });
  const d = C.draftFromOrder(o);
  d.customerEmail = "";
  assert.equal(C.clearedFieldProblems(o, d)[0].field, "customerEmail");
  assert.equal("customerEmail" in C.buildThirdPartyPatch(o, d, { allowMoney: true }).body, false);
  const o2 = loaded({ shippingAddressSnapshot: { area: "Dhanmondi" } });
  const d2 = C.draftFromOrder(o2);
  d2.snapshot = {};
  assert.deepEqual(C.buildThirdPartyPatch(o2, d2, { allowMoney: false }).body.shippingAddressSnapshot, {});
});

test("money edit blocker mirrors the server", () => {
  assert.equal(C.thirdPartyMoneyEditBlocker(loaded()), null);
  assert.match(C.thirdPartyMoneyEditBlocker(loaded({ status: "SHIPPED" })), /can only be edited while/);
  assert.match(C.thirdPartyMoneyEditBlocker(loaded({ invoice: { id: "i" } })), /invoice/);
  assert.match(C.thirdPartyMoneyEditBlocker(loaded({ paymentStatus: "PAID" })), /payment/);
  assert.match(C.thirdPartyMoneyEditBlocker(loaded({ payments: [{}] })), /payment/);
});

test("website edit: validation uses the website phone rule, patch is changed-fields-only", () => {
  const o = { customerName: "A", customerPhone: "01712345678", customerEmail: null, shippingAddress: "House 1 Dhaka", shippingAddressSnapshot: null };
  const d = { customerName: "A", customerPhone: "01712345678", customerEmail: "", shippingAddress: "House 1 Dhaka", snapshot: {} };
  assert.deepEqual(C.websiteProblems(d), []);
  assert.deepEqual(C.buildWebsitePatch(o, d), {});
  assert.deepEqual(C.buildWebsitePatch(o, { ...d, customerName: "B" }), { customerName: "B" });
  assert.ok(C.websiteProblems({ ...d, customerPhone: "abc" }).some((p) => p.field === "customerPhone"));
  assert.equal(C.websiteItemsEditable({ status: "PENDING", paymentStatus: "UNPAID" }), true);
  assert.equal(C.websiteItemsEditable({ status: "PENDING", paymentStatus: "UNPAID", importSource: "Daraz" }), false);
  assert.equal(C.websiteItemsEditable({ status: "CONFIRMED", paymentStatus: "UNPAID" }), false);
});

test("list params: exact sourceName only for third-party, blanks dropped, paging bounded", () => {
  const f = { page: 0, limit: 5000, search: "  x ", sourceName: " Daraz ", status: "", sortBy: "total", sortOrder: "asc" };
  assert.deepEqual(C.buildOrderListParams("THIRD_PARTY", f), { page: 1, limit: 100, search: "x", sourceName: "Daraz", sortBy: "total", sortOrder: "asc" });
  assert.equal("sourceName" in C.buildOrderListParams("WEBSITE", f), false);
  assert.deepEqual(C.buildOrderListParams("WEBSITE", {}), { page: 1, limit: 20 });
});

test("envelope + list page readers", () => {
  assert.deepEqual(C.unwrapEnvelope({ success: true, data: { a: 1 } }), { a: 1 });
  assert.deepEqual(C.unwrapEnvelope({ a: 1 }), { a: 1 });
  const p = C.readListPage({ data: [{ id: 1 }], meta: { total: 41, page: 3, limit: 20, totalPages: 3 } });
  assert.equal(p.total, 41);
  assert.equal(C.readListPage(undefined).rows.length, 0);
});

test("kind classification mirrors the server", () => {
  assert.equal(C.orderKindOf({ importSource: "Daraz" }), "THIRD_PARTY");
  assert.equal(C.orderKindOf({ creationChannel: "CSV_IMPORT" }), "THIRD_PARTY");
  assert.equal(C.orderKindOf({ creationChannel: null }), "WEBSITE");
});

const bulkRow = (id, over = {}) => ({ externalOrderId: id, customerName: "A B", customerPhone: "01712345678", shippingAddress: "House 1 Dhaka", items: [{ sku: "S1", quantity: 1, unitPrice: 10 }], ...over });
const src1 = { sourceName: "Daraz", sourcePlatform: "OTHER", sourceUrl: "" };

test("bulk parse: applies one source, flags per-row problems, limits", () => {
  const ok = C.parseBulkOrders(JSON.stringify([bulkRow("1"), bulkRow("2")]), src1);
  assert.equal(ok.fatal, null);
  assert.equal(ok.rowProblems.length, 0);
  assert.equal(ok.orders[0].sourceName, "Daraz");
  const bad = C.parseBulkOrders(JSON.stringify([bulkRow("1"), bulkRow("1"), bulkRow("3", { sourceName: "Other" }), bulkRow("4", { extra: 1 }), bulkRow("5", { total: 1 })]), src1);
  const by = Object.fromEntries(bad.rowProblems.map((r) => [r.index, r.messages.join("|")]));
  assert.match(by[1], /more than once/);
  assert.match(by[2], /one source per request/);
  assert.match(by[3], /not a supported field/);
  assert.match(by[4], /total must equal/);
  assert.match(C.parseBulkOrders("not json", src1).fatal, /not valid JSON/);
  assert.match(C.parseBulkOrders("[]", src1).fatal, /empty/);
  assert.match(C.parseBulkOrders(JSON.stringify(Array.from({ length: 101 }, (_, i) => bulkRow(String(i)))), src1).fatal, /At most 100/);
  assert.ok(C.parseBulkOrders(JSON.stringify([bulkRow("1")]), { ...src1, sourceName: "x" }).fatal);
});

test("bulk result helpers: retry only INVALID/FAILED, never CREATED or DUPLICATE", () => {
  const res = { total: 4, created: 1, duplicates: 1, invalid: 1, failed: 1, results: [
    { index: 0, status: "CREATED" }, { index: 1, status: "DUPLICATE" }, { index: 2, status: "INVALID" }, { index: 3, status: "FAILED" } ] };
  assert.deepEqual(C.retryableBulkIndexes(res), [2, 3]);
  assert.equal(C.bulkSummaryText(res), "1 of 4 created · 1 already existed · 1 invalid · 1 failed");
});

const apiErr = (status, data) => ({ response: { status, data }, request: {} });

test("API errors: flat + legacy bodies, 409 duplicate vs conflict, 404, 403, network", () => {
  const dup = describeOrderApiError(apiErr(409, { message: "This external order is already recorded as order X", code: "DUPLICATE_EXTERNAL_ORDER" }), "f");
  assert.equal(dup.kind, "duplicate");
  const conf = describeOrderApiError(apiErr(409, { message: "Order X was changed by another request - please refresh and try again." }), "f");
  assert.equal(conf.kind, "conflict");
  const val = describeOrderApiError(apiErr(400, { message: "a, b", errors: ["a", "b"] }), "f");
  assert.deepEqual(val.errors, ["a", "b"]);
  assert.equal(describeOrderApiError(apiErr(400, { message: ["x", "y"] }), "f").message, "x, y");
  assert.equal(describeOrderApiError(apiErr(400, { message: { message: "nested" } }), "f").message, "nested");
  assert.equal(describeOrderApiError(apiErr(404, { message: "Order not found" }), "f").kind, "not_found");
  assert.equal(describeOrderApiError(apiErr(403, { message: "PERMISSION_DENIED: orders.update" }), "f").message, "You don't have permission to do this.");
  assert.equal(describeOrderApiError({ request: {}, code: "ERR_NETWORK" }, "f").kind, "network");
  assert.equal(describeOrderApiError(apiErr(500, undefined), "f").kind, "server");
  assert.equal(fieldOfServerProblem("customerPhone is not a valid phone number"), "customerPhone");
});

// ---- wiring (source scans, same style as the other UI tests) -------------------------------------------------
test("endpoints point at the 11EB routes", () => {
  const e = src("lib/endpoints.ts");
  for (const r of ['"/v1/orders/website"', '"/v1/orders/third-party"', '"/v1/orders/third-party/bulk"', "/v1/orders/third-party/${id}", "/v1/orders/website/${id}/items"]) assert.ok(e.includes(r), r);
});

test("screens use only existing permission keys and gate by the right ones (unified screens, 11EK)", () => {
  const allowed = new Set(["orders.view", "orders.create", "orders.update", "orders.import", "orders.edit_pricing", "orders.process", "orders.ship", "orders.deliver", "orders.cancel", "orders.return", "orders.refund", "orders.restore", "orders.delete", "orders.bulk_update"]);
  const files = ["app/admin/sales/_components/OrderForm/OrderForm.tsx", "app/admin/sales/_components/OrderForm/OrderItemsEditor.tsx", "app/admin/sales/orders/create/page.tsx", "app/admin/sales/orders/[id]/edit/page.tsx"].map((f) => src(f));
  for (const s of files) for (const m of s.matchAll(/"(orders\.[a-z_]+)"/g)) assert.ok(allowed.has(m[1]), m[1]);
  assert.match(files[0], /canEditPricing/); // prices / amounts
  assert.match(files[0], /hasPermission\("orders\.process"\)/); // starting status Confirmed
  assert.match(files[0], /hasPermission\("orders\.update"\) \|\| hasPermission\("orders\.deliver"\)/); // initial paid states
  assert.match(files[2], /canCreate/);
  assert.match(files[2], /canImport/); // third-party create
  assert.match(files[3], /canUpdate/); // edit
});
test("edit sends expectedUpdatedAt through the body builder, shows a reload on a stale conflict and re-keys on a reloaded order (11EK)", () => {
  const f = src("app/admin/sales/_components/OrderForm/OrderForm.tsx");
  assert.match(f, /buildEditBody\(values, \{ kind: formKind, platformLocked: choices\.locked, expectedUpdatedAt: order\?\.updatedAt/);
  assert.match(f, /onReload/);
  assert.match(f, /STALE_ORDER/);
  assert.match(src("app/admin/sales/orders/[id]/edit/page.tsx"), /key=\{`\$\{order\.id\}-\$\{order\.updatedAt\}`\}/);
});
test("the unified list sends every filter to the server and never filters rows locally (11EK)", () => {
  const l = src("app/admin/sales/_components/OrderComp/index.tsx");
  assert.match(l, /platform: filters\.platform/);
  assert.doesNotMatch(l, /rawOrders\.filter\(|rows\.filter\(/);
});
test("legacy items route stays the default of the hook; the sidebar offers Create Order; the per-kind pages only redirect (11EK)", () => {
  assert.match(src("hooks/useOrders.ts"), /ordersService\.updateItems\(id, payload\)/);
  assert.match(src("app/admin/_components/constant/adminSidebarData.tsx"), /name: "Create Order"/);
  for (const [file, target] of [
    ["website/page.tsx", "/admin/sales/orders"], ["third-party/page.tsx", "/admin/sales/orders"],
    ["website/create/page.tsx", "/admin/sales/orders/create"], ["third-party/create/page.tsx", "/admin/sales/orders/create"],
    ["third-party/bulk/page.tsx", "/admin/sales/orders/bulk-csv"], ["import/page.tsx", "/admin/sales/orders/bulk-csv"],
    ["deleted/page.tsx", "/admin/sales/orders?view=deleted"],
  ]) {
    const s = src(`app/admin/sales/orders/${file}`);
    assert.ok(s.includes(`redirect("${target}")`), file);
    assert.equal(/useQuery|OrderForm|<Table/.test(s), false, `${file} must only redirect`);
  }
  for (const k of ["website", "third-party"]) {
    assert.match(src(`app/admin/sales/orders/${k}/[id]/edit/page.tsx`), /redirect\(`\/admin\/sales\/orders\/\$\{encodeURIComponent\(id\)\}\/edit`\)/);
    assert.match(src(`app/admin/sales/orders/${k}/[id]/page.tsx`), /redirect\(`\/admin\/sales\/orders\/\$\{encodeURIComponent\(id\)\}`\)/);
  }
});
