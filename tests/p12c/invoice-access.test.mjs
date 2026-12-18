// Run with: node --test tests/p12c/invoice-access.test.mjs   (Node 22+: types are stripped natively)
// 12C-A-F3: invoice permission gating in the admin UI. The server is the real enforcement; this checks what is SHOWN.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { deriveInvoiceAccess } from "../../src/lib/invoiceAccess.ts";
import { printDocumentTypesFor } from "../../src/lib/printDocuments.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const has = (...keys) => (k) => keys.includes(k);

test("deriveInvoiceAccess maps each key to exactly one capability", () => {
  assert.deepEqual(deriveInvoiceAccess(has()), { canView: false, canManage: false, canExport: false, canPrint: false, canSend: false, canDelete: false });
  const one = (k) => Object.values(deriveInvoiceAccess(has(k))).filter(Boolean).length;
  for (const k of ["invoices.view", "invoices.manage", "invoices.export", "invoices.print", "invoices.send", "invoices.delete"]) assert.equal(one(k), 1, k);
  assert.equal(deriveInvoiceAccess(has("invoices.export")).canExport, true);
  assert.equal(deriveInvoiceAccess(has("invoices.manage")).canManage, true);
});

test("old orders.* keys no longer grant any invoice capability", () => {
  assert.deepEqual(deriveInvoiceAccess(has("orders.view", "orders.update", "orders.print", "orders.cancel")),
    { canView: false, canManage: false, canExport: false, canPrint: false, canSend: false, canDelete: false });
});

test("print menu: INVOICE only with invoices.print; picking list and labels stay available", () => {
  assert.ok(!printDocumentTypesFor(false).includes("INVOICE"));
  assert.ok(printDocumentTypesFor(true).includes("INVOICE"));
  assert.ok(printDocumentTypesFor(false).length >= 1);
  assert.equal(printDocumentTypesFor(true).length, printDocumentTypesFor(false).length + 1);
});

test("wiring: every invoice UI surface is gated by the dedicated keys", () => {
  const page = read("src/app/admin/sales/_components/InvoiceComp/index.tsx");
  assert.match(page, /deriveInvoiceAccess\(hasPermission\)/);
  assert.match(page, /canExport && \(/);
  assert.match(page, /canPrint && \(/);
  assert.match(page, /!permsLoading && !canView/);
  assert.doesNotMatch(page, /hasPermission\("orders\./);
  const detail = read("src/app/admin/sales/orders/[id]/page.tsx");
  assert.match(detail, /invoiceAccess\.canExport/);
  assert.match(detail, /invoiceAccess\.canManage/);
  const menu = read("src/components/admin/print/PrintMenu.tsx");
  assert.match(menu, /printDocumentTypesFor\(hasPermission\("invoices\.print"\)\)/);
  assert.doesNotMatch(menu, /PRINT_DOCUMENT_TYPES/);
  const bulk = read("src/app/admin/sales/_components/OrderComp/index.tsx");
  assert.match(bulk, /printDocumentTypesFor/);
  assert.match(bulk, /printDocumentTypesFor\(hasPermission\("invoices\.print"\)\)/);
  assert.doesNotMatch(bulk, /PRINT_DOCUMENT_TYPES/);
  const side = read("src/app/admin/_components/constant/adminSidebarData.tsx");
  assert.match(side, /name: "Invoices", path: "\/admin\/sales\/invoices", permission: "invoices\.view"/);
});
