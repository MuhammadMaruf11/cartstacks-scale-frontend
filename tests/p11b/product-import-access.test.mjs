// Run with: npx tsx --test tests/p11b/product-import-access.test.mjs   (or: node --experimental-strip-types --test ...)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { deriveProductImportAccess } from "../../src/lib/productImportAccess.ts";
import { productImportActions } from "../../src/lib/productImportStatus.ts";

const has = (...keys) => (k) => keys.includes(k);

test("import is controlled only by products.import (create/update/view do not imply it)", () => {
  assert.equal(deriveProductImportAccess(has("products.import")).canImport, true);
  assert.equal(deriveProductImportAccess(has("products.create", "products.update", "products.view")).canImport, false);
  assert.equal(deriveProductImportAccess(has()).canImport, false);
});

test("batch actions: confirm only for a preview with valid rows; retry only for failed rows", () => {
  assert.equal(productImportActions({ status: "PREVIEWED", validRows: 3 }).canConfirm, true);
  assert.equal(productImportActions({ status: "PREVIEWED", validRows: 0, invalidRows: 2 }).canConfirm, false);
  assert.equal(productImportActions({ status: "COMPLETED", validRows: 3 }).canConfirm, false);
  assert.equal(productImportActions({ status: "COMPLETED_WITH_ERRORS", failedRows: 2 }).canRetry, true);
  assert.equal(productImportActions({ status: "COMPLETED_WITH_ERRORS", failedRows: 0, invalidRows: 2 }).canRetry, false);
  assert.equal(productImportActions({ status: "COMPLETED_WITH_ERRORS", invalidRows: 2 }).hasFailedDownload, true);
  assert.equal(productImportActions({ status: "PREVIEWED", validRows: 1 }).canDiscard, true);
  assert.equal(productImportActions({ status: "COMPLETED" }).canDiscard, false);
});

test("sidebar link and page are gated by products.import", () => {
  const side = readFileSync(new URL("../../src/app/admin/_components/constant/adminSidebarData.tsx", import.meta.url), "utf8");
  assert.match(side, /bulk-upload"[\s\S]{0,80}permission: "products\.import"/);
  const page = readFileSync(new URL("../../src/app/admin/products/bulk-upload/page.tsx", import.meta.url), "utf8");
  assert.match(page, /deriveProductImportAccess/);
  assert.match(page, /products\.import/);
});

test("11DM-FIX: a settled batch with rows a crashed run never reached (VALID) offers retry; a fully settled one does not", () => {
  assert.equal(productImportActions({ status: "COMPLETED_WITH_ERRORS", failedRows: 0, validRows: 2 }).canRetry, true);
  assert.equal(productImportActions({ status: "COMPLETED_WITH_ERRORS", failedRows: 0, validRows: 0, invalidRows: 2 }).canRetry, false);
  assert.equal(productImportActions({ status: "COMPLETED", validRows: 0, failedRows: 0 }).canRetry, false);
  assert.equal(productImportActions({ status: "PREVIEWED", validRows: 3 }).canRetry, false);
  assert.equal(productImportActions({ status: "PROCESSING", validRows: 3 }).canRetry, false);
});


test("11DM audit: an expired PROCESSING lease exposes recovery, but a fresh or missing lease does not", () => {
  const now = Date.parse("2026-11-18T12:00:00.000Z");
  assert.equal(productImportActions({ status: "PROCESSING", lockedAt: "2026-11-18T11:49:59.999Z" }, now).canRetry, true);
  assert.equal(productImportActions({ status: "PROCESSING", lockedAt: "2026-11-18T11:50:00.001Z" }, now).canRetry, false);
  assert.equal(productImportActions({ status: "PROCESSING", lockedAt: null }, now).canRetry, false);
});

test("11DM audit: product import page refreshes lease eligibility and explains recovery/history errors", () => {
  const page = readFileSync(new URL("../../src/app/admin/products/bulk-upload/page.tsx", import.meta.url), "utf8");
  assert.match(page, /setInterval\(\(\) => setNowMs/);
  assert.match(page, /Recover & retry/);
  assert.match(page, /history\.isError/);
  assert.match(page, /history\.refetch\(\)/);
  assert.match(page, /still ready/);
});


test("manual order UI (unified Create Order form, 11EK) disables initial paid states without payment permission and gates Confirmed by orders.process", () => {
  const form = readFileSync(new URL("../../src/app/admin/sales/_components/OrderForm/OrderForm.tsx", import.meta.url), "utf8");
  assert.match(form, /hasPermission\("orders\.update"\) \|\| hasPermission\("orders\.deliver"\)/);
  assert.match(form, /canSetInitialPayment[\s\S]*PARTIALLY_PAID[\s\S]*PAID/);
  assert.match(form, /value="PARTIALLY_PAID" disabled=\{!canSetInitialPayment\}/);
  assert.match(form, /value="PAID" disabled=\{!canSetInitialPayment\}/);
  assert.match(form, /value="CONFIRMED" disabled=\{!canInitiallyConfirm\}/);
  assert.match(form, /Amount received/);
  assert.match(form, /paymentAmount/);
  assert.match(form, /recorded as paid when created/);
});
