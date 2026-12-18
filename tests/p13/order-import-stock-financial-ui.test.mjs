import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// PHASE 11DK - frontend pins for the stock / financial rules of the order CSV import. The server decides everything; these
// tests only make sure the UI neither promises nor sends anything that contradicts those rules.
// SOURCE-PIN TESTS (they read the source files, like the 11DG ones above); they do not render React.

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const service = read("../../src/services/ordersService.ts");
const detail = read("../../src/app/admin/sales/orders/[id]/page.tsx");

// the body of one `name: async (...) => { ... },` entry of the orders service
const entry = (name) => {
  const start = service.indexOf(`${name}: async`);
  assert.ok(start >= 0, `${name} exists`);
  const end = service.indexOf("\n  },", start);
  return service.slice(start, end);
};

// 11EK: the legacy adapter-based "Import Orders" screen (OrderImportPanel, useOrderImports, /orders/import) was removed in favour of
// the single Bulk CSV Orders page. Source-pin tests that read those deleted files were retired with them; the pure helper tests
// below still run. The bulk CSV rules are covered by backend order-bulk-csv.plan.test.mjs and tests/p11ef/order-bulk-csv.test.mjs.
test("preview sends only the adapter, the source name and the file - never a status, payment, price or stock field", () => {
  const body = entry("importPreview");
  const appended = [...body.matchAll(/form\.append\("([^"]+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(appended, ["adapter", "file", "sourceName"]);
});

test("confirm and retry POST with no request body (the server uses the previewed rows; the client cannot alter figures)", () => {
  for (const name of ["importConfirm", "importRetry", "importDiscard"]) {
    const body = entry(name);
    const call = body.match(/clientApi\.post\(([^)]*(?:\([^)]*\))?[^)]*)\)/);
    assert.ok(call, `${name} posts`);
    assert.equal(call[1].includes(","), false, `${name} sends no body / options: ${call[1]}`);
  }
});

test("the imported-order notice says the totals are the source's own and that no stock moves, including on cancel", () => {
  assert.ok(detail.includes("Totals and prices are the source’s own."));
  assert.ok(detail.includes("did not change website stock, coupons or payments"));
  assert.ok(detail.includes("cancelling it does not restock"));
});

test("11EK: items of a third-party order are editable on the unified edit screen only before shipping, unpaid and uninvoiced (rule lives in itemsEditBlocker)", async () => {
  const { itemsEditBlocker } = await import("../../src/lib/orderForm.ts");
  const base = { kind: "THIRD_PARTY", status: "PENDING", paymentStatus: "UNPAID", hasInvoice: false, paymentCount: 0 };
  assert.equal(itemsEditBlocker(base), null);
  assert.ok(itemsEditBlocker({ ...base, status: "SHIPPED" }));
  assert.ok(itemsEditBlocker({ ...base, paymentStatus: "PAID" }));
  assert.ok(!/EditOrderItemsModal/.test(detail), "the old items modal is gone: the detail page links to the unified Edit order screen");
});

test("external status / payment words are displayed as the source's words, never mapped to a website status", () => {
  assert.ok(detail.includes("not a website status or payment"));
});
