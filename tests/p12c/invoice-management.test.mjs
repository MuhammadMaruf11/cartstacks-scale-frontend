// Run with: node --test tests/p12c/invoice-management.test.mjs   (Node 22+: types are stripped natively)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  GENERATE_MAX_ORDERS, INVOICE_SORT_FIELDS, ELIGIBLE_SORT_FIELDS, formatCents, tk, paidText, dueText, buildInvoiceParams, buildEligibleParams,
  initialListState, applyFilterChange, applyTableChange, sortOrderFor, clampSelection, generateButtonLabel, generateSummary, problemRows, itemSubline,
} from "../../src/lib/invoiceList.ts";

import { norm, callArgs, stripComments } from "../_lib/source.mjs";
const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("money: cents formatter matches the PDF's (2 decimals, no float drift)", () => {
  assert.equal(formatCents(186500), "1865.00");
  assert.equal(formatCents(186550), "1865.50");
  assert.equal(formatCents(10 + 20), "0.30"); // 0.1 + 0.2 style drift cannot happen in cents
  assert.equal(tk(20000), "TK 200.00");
  assert.equal(formatCents(NaN), "0.00");
});

test("paid / due cells: an unrecorded legacy partial payment is labelled, never a made-up number", () => {
  assert.equal(paidText({ paidCents: 50000, amountKnown: true }), "TK 500.00");
  assert.equal(dueText({ dueCents: 136500, amountKnown: true }), "TK 1365.00");
  assert.equal(paidText({ paidCents: 0, amountKnown: false }), "Partial (not recorded)");
  assert.equal(dueText({ dueCents: 186500, amountKnown: false }), "Not recorded");
});

test("params: blanks dropped, search trimmed, only whitelisted sort keys sent", () => {
  const s = { ...initialListState(), search: "  BK-10   x ", paymentStatus: "PAID", platform: "  ", dateFrom: "2026-11-01", sortBy: "total", sortOrder: "asc" };
  assert.deepEqual(buildInvoiceParams(s), { page: 1, limit: 20, search: "BK-10 x", paymentStatus: "PAID", dateFrom: "2026-11-01", sortBy: "total", sortOrder: "asc" });
  assert.deepEqual(buildInvoiceParams({ ...initialListState(), sortBy: "passwordHash", sortOrder: "asc" }), { page: 1, limit: 20 });
  // payment status is not a sort key of the eligible-order list
  assert.equal("sortBy" in buildEligibleParams({ ...initialListState(), sortBy: "paymentStatus" }), false);
  assert.equal(buildEligibleParams({ ...initialListState(), sortBy: "orderNumber" }).sortBy, "orderNumber");
  assert.equal(buildInvoiceParams({ ...initialListState(), page: 0 }).page, 1);
});

test("a filter / search change goes back to page 1", () => {
  const s = { ...initialListState(), page: 7 };
  assert.equal(applyFilterChange(s, { search: "x" }).page, 1);
  assert.equal(applyFilterChange(s, { paymentStatus: "PAID" }).paymentStatus, "PAID");
});

test("table change: paging keeps the sort; a new sort or page size resets to page 1; a third click clears the sort", () => {
  let s = { ...initialListState(), page: 3 };
  s = applyTableChange(s, { current: 4, pageSize: 20 }, undefined, INVOICE_SORT_FIELDS);
  assert.equal(s.page, 4);
  s = applyTableChange(s, { current: 4, pageSize: 20 }, { field: "total", order: "ascend" }, INVOICE_SORT_FIELDS);
  assert.deepEqual([s.sortBy, s.sortOrder, s.page], ["total", "asc", 1]);
  s = applyTableChange({ ...s, page: 5 }, { current: 5, pageSize: 20 }, { field: "total", order: "ascend" }, INVOICE_SORT_FIELDS);
  assert.equal(s.page, 5); // same sort -> page kept
  s = applyTableChange(s, { current: 5, pageSize: 50 }, { field: "total", order: "ascend" }, INVOICE_SORT_FIELDS);
  assert.deepEqual([s.pageSize, s.page], [50, 1]);
  s = applyTableChange(s, { current: 1, pageSize: 50 }, { field: "total", order: "descend" }, INVOICE_SORT_FIELDS);
  assert.equal(s.sortOrder, "desc");
  s = applyTableChange(s, { current: 1, pageSize: 50 }, { field: "total", order: null }, INVOICE_SORT_FIELDS);
  assert.deepEqual([s.sortBy, s.sortOrder], [undefined, undefined]);
  // an unknown column key is ignored
  assert.equal(applyTableChange(initialListState(), { current: 1 }, { field: "actions", order: "ascend" }, INVOICE_SORT_FIELDS).sortBy, undefined);
  assert.equal(sortOrderFor({ ...initialListState(), sortBy: "total", sortOrder: "asc" }, "total"), "ascend");
  assert.equal(sortOrderFor({ ...initialListState(), sortBy: "total", sortOrder: "asc" }, "createdAt"), null);
});

test("selection is capped at the backend limit and de-duplicated", () => {
  assert.equal(GENERATE_MAX_ORDERS, 50);
  const many = Array.from({ length: 60 }, (_, i) => `o${i}`);
  const c = clampSelection([...many, "o0", ""]);
  assert.equal(c.ids.length, 50);
  assert.equal(c.truncated, true);
  assert.deepEqual(clampSelection(["a", "a", "b"]), { ids: ["a", "b"], truncated: false });
});

test("generate labels and summary", () => {
  assert.equal(generateButtonLabel(1), "Generate 1 invoice");
  assert.equal(generateButtonLabel(12), "Generate 12 invoices");
  assert.equal(generateSummary({ created: 3, existing: 1, skipped: 2, failed: 1 }), "3 created, 1 already had an invoice, 2 skipped, 1 failed");
  assert.equal(generateSummary({ created: 2, existing: 0, skipped: 0, failed: 0 }), "2 created");
  assert.equal(generateSummary({ created: 0, existing: 0, skipped: 0, failed: 0 }), "Nothing to generate");
  const r = { requested: 3, created: 1, existing: 0, skipped: 1, failed: 1, results: [
    { orderId: "a", orderNumber: "B1", outcome: "CREATED" }, { orderId: "b", orderNumber: "B2", outcome: "SKIPPED", reason: "x" }, { orderId: "c", orderNumber: "B3", outcome: "FAILED", reason: "y" },
  ] };
  assert.deepEqual(problemRows(r).map((x) => x.orderId), ["b", "c"]);
});

test("item subline shows SKU and variation only when present", () => {
  assert.equal(itemSubline({ sku: "H1", variation: "Black / M" }), "SKU: H1   Variation: Black / M");
  assert.equal(itemSubline({ sku: "H1", variation: null }), "SKU: H1");
  assert.equal(itemSubline({ sku: null, variation: null }), "");
});

test("sort / limit constants stay in step with the backend source", () => {
  const be = (p) => { try { return readFileSync(new URL(`../../../be/${p}`, import.meta.url), "utf8"); } catch { return null; } };
  const src = be("src/modules/invoices/invoice-query.util.ts");
  if (!src) return; // frontend ZIP on its own: nothing to compare against
  const grab = (name) => [...src.slice(src.indexOf(name), src.indexOf("] as const", src.indexOf(name))).matchAll(/'([A-Za-z]+)'/g)].map((m) => m[1]);
  assert.deepEqual(grab("INVOICE_SORT_FIELDS"), [...INVOICE_SORT_FIELDS]);
  assert.deepEqual(grab("ELIGIBLE_SORT_FIELDS"), [...ELIGIBLE_SORT_FIELDS]);
});

// ---------------------------------------------------------------------------------- wiring (source-level guards)
test("the preview renders the server's view.summary - it does not recompute totals", () => {
  // 12C-A-F2: the header label lines moved into lib/invoiceList.ts (shared by the preview and the print copy)
  const tpl = read("src/app/admin/sales/_components/InvoiceComp/InvoiceTemplate.tsx") + read("src/lib/invoiceList.ts");
  assert.match(tpl, /view\.summary/);
  assert.doesNotMatch(tpl, /paymentStatus === ["']PAID["']/); // the old "paid = total if PAID else 0" shortcut is gone
  assert.doesNotMatch(tpl, /Billing To/); // the schema has no billing address
  for (const s of ["Platform", "Order No", "Payment Method", "Payment Status", "Delivery Address", "Customer"]) assert.ok(tpl.includes(s), s);
});

test("the invoice list is server-driven: no client-side filtering / paging, preview loads the detail view", () => {
  const raw = read("src/app/admin/sales/_components/InvoiceComp/index.tsx");
  const comp = stripComments(raw);
  const n = norm(comp);
  assert.match(comp, /useInvoices\(/);
  assert.match(comp, /useInvoiceDetail\(/);
  // the request is built from the controls by the shared param builder, and the table renders the server's rows untouched
  assert.match(n, /buildInvoiceParams\(\{ \.\.\.state, search: debouncedSearch \}\)/);
  assert.match(n, /const rows: InvoiceListRow\[\] = Array\.isArray\(payload\?\.data\) \? payload\.data : \[\]/);
  assert.match(n, /dataSource=\{rows\}/);
  // pagination comes from the server's meta, and page / size / sort changes go back through applyTableChange (-> new request)
  assert.match(n, /pagination=\{\{ current: meta\.page, pageSize: meta\.limit, total: meta\.total/);
  assert.match(n, /onChange=\{onTableChange as any\}/);
  assert.match(n, /applyTableChange\(s, \{ current: p\.current, pageSize: p\.pageSize \}/);
  // behavioural: nothing re-filters / re-sorts / re-slices the server's page. (A `.filter` that only narrows the TYPE of
  // antd's selected row keys is fine and is the one allowed use; it never touches rows / dataSource.)
  for (const bad of [/\brows\s*\.\s*(filter|slice|sort|splice)\(/, /\bpayload\??\.data\s*\.\s*(filter|slice|sort|splice)\(/, /dataSource=\{[^}]*\.(filter|slice|sort)\(/])
    assert.doesNotMatch(n, bad, `client-side data shaping: ${bad}`);
  const filters = callArgs(comp, "keys.filter").concat(callArgs(comp, ".filter"));
  assert.ok(comp.match(/\.filter\(/g)?.length <= 1, "only the selected-key type guard may use .filter");
  void filters;
  assert.doesNotMatch(comp, /limit: 50 \}/); // the old "first 50 only" fetch is gone
  assert.match(comp, /canManage: canGenerate/); // generating is a write: gated like POST /invoices (12C-A-F3: dedicated key)
});

test("service + endpoints expose list / eligible / generate", () => {
  const svc = read("src/services/paymentsInvoicesService.ts");
  assert.match(svc, /getEligibleOrders/);
  assert.match(svc, /generate:/);
  const ep = read("src/lib/endpoints.ts");
  assert.match(ep, /eligibleOrders: "\/v1\/invoices\/eligible-orders"/);
  assert.match(ep, /generate: "\/v1\/invoices\/generate"/);
});
