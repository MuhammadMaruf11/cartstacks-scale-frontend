// Phase 12A frontend tests. Run: node --test tests/p12a/*.test.mjs   (Node 22+, strips types natively)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { deriveProductImportAccess } from "../../src/lib/productImportAccess.ts";
import { buildExportRequest, describeExport, hasActiveFilters, readBlobError, EXPORT_FILTER_KEYS } from "../../src/lib/productExport.ts";
import { previewItems, resultItems, outcomeText, hasProblems, invalidLineCount } from "../../src/lib/productImportSummary.ts";

const read = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");
const has = (...keys) => (k) => keys.includes(k);

test("export needs products.export AND products.view; import and export are independent", () => {
  assert.equal(deriveProductImportAccess(has("products.export", "products.view")).canExport, true);
  assert.equal(deriveProductImportAccess(has("products.export")).canExport, false);
  assert.equal(deriveProductImportAccess(has("products.view", "products.import")).canExport, false);
  assert.equal(deriveProductImportAccess(has("products.export", "products.view")).canImport, false);
  assert.equal(deriveProductImportAccess(has("products.import")).canSeeGuide, true);
  assert.equal(deriveProductImportAccess(has("products.export")).canSeeGuide, true);
  assert.equal(deriveProductImportAccess(has("products.view")).canSeeGuide, false);
});

test("export request: selected sends de-duplicated ids only; all sends neither ids nor filters", () => {
  assert.deepEqual(buildExportRequest({ scope: "selected", selectedIds: ["a", "b", "a"], includeVariations: true }), { scope: "selected", ids: ["a", "b"], includeVariations: true });
  assert.deepEqual(buildExportRequest({ scope: "all", selectedIds: ["a"], includeVariations: false }), { scope: "all", includeVariations: false });
});

test("export request: filtered keeps only real list filters (never paging / sorting), trims, drops blanks", () => {
  const body = buildExportRequest({
    scope: "filtered", selectedIds: [], search: "  helmet ",
    filters: { categoryId: "c1", isActive: "true", sortBy: "name_asc", page: 3, limit: 50, minPrice: "", evil: "x" },
    includeVariations: true,
  });
  assert.deepEqual(body.filters, { search: "helmet", categoryId: "c1", isActive: "true" });
  assert.ok(!("ids" in body));
  for (const banned of ["page", "limit", "sortBy"]) assert.ok(!EXPORT_FILTER_KEYS.includes(banned));
  assert.equal(hasActiveFilters("", {}), false);
  assert.equal(hasActiveFilters("x", {}), true);
  assert.equal(hasActiveFilters("", { sortBy: "newest" }), false);
});

test("export wording is plain and honest about what is included", () => {
  assert.match(describeExport("selected", { selected: 0 }), /Select products/);
  assert.match(describeExport("selected", { selected: 1 }), /1 product you ticked/);
  assert.match(describeExport("filtered", { selected: 0, filteredTotal: 12 }), /12 products matching/);
  assert.match(describeExport("all", { selected: 0, total: 1 }), /1 product\)/);
});

test("a failed export (error body arrives as a Blob) shows the server's own message", async () => {
  const blob = new Blob([JSON.stringify({ message: "42 products match, but one export is limited to 5000." })]);
  assert.match(await readBlobError(blob, "fallback"), /limited to 5000/);
  assert.equal(await readBlobError(new Blob(["<html>"]), "fallback"), "fallback");
  assert.equal(await readBlobError(undefined, "fallback"), "fallback");
  assert.equal(await readBlobError(new Blob([JSON.stringify({ message: ["a", "b"] })]), "x"), "a b");
});

const batch = (o = {}) => ({
  status: "PREVIEWED", totalLines: 7, totalProducts: 5, validRows: 2, invalidRows: 2, createdRows: 0, updatedRows: 0, skippedRows: 1, failedRows: 0,
  summary: { newProducts: 1, updatedProducts: 1, unchangedProducts: 1, invalidProducts: 2, newVariations: 3, updatedVariations: 1, unchangedVariations: 1, skuConflicts: 1 },
  rows: [{ status: "VALID", lines: [2, 3] }, { status: "INVALID", lines: [4] }, { status: "INVALID", lines: [5, 6] }, { status: "VALID", lines: [7] }, { status: "SKIPPED", lines: [8] }],
  ...o,
});
const byKey = (items) => Object.fromEntries(items.map((i) => [i.key, i.value]));

test("preview tiles: total / valid / invalid rows, new + existing products and variations, SKU conflicts", () => {
  const t = byKey(previewItems(batch()));
  assert.deepEqual(t, { lines: 7, valid: 4, invalid: 3, newProducts: 1, updatedProducts: 1, newVariations: 3, updatedVariations: 1, unchanged: 1, sku: 1 });
  assert.equal(invalidLineCount(batch()), 3);
  assert.equal(invalidLineCount(batch({ rows: undefined })), 2); // falls back to the invalid product count
  assert.equal(previewItems(batch()).find((i) => i.key === "invalid").tone, "bad");
  assert.equal(previewItems(batch({ invalidRows: 0, rows: [] })).find((i) => i.key === "invalid").tone, "neutral");
});

test("result tiles never hide failures and the outcome text never claims success when something failed", () => {
  const done = batch({ status: "COMPLETED_WITH_ERRORS", createdRows: 3, updatedRows: 1, failedRows: 2, invalidRows: 1 });
  const t = byKey(resultItems(done));
  assert.equal(t.created, 3); assert.equal(t.updated, 1); assert.equal(t.failed, 2);
  const o = outcomeText(done);
  assert.equal(o.tone, "error");
  assert.match(o.text, /Not everything was imported/);
  assert.match(o.text, /2 failed/);
  assert.doesNotMatch(o.text, /success/i);
  assert.equal(hasProblems(done), true);
  assert.equal(outcomeText(batch({ status: "COMPLETED", createdRows: 2, updatedRows: 1, skippedRows: 0, invalidRows: 0, failedRows: 0 })).tone, "success");
  assert.equal(outcomeText(batch({ status: "COMPLETED", createdRows: 2, invalidRows: 1, failedRows: 0 })).tone, "warning");
  assert.equal(outcomeText(batch()).tone, "warning"); // preview with invalid rows
  assert.equal(outcomeText(batch({ invalidRows: 0 })).tone, "success");
  assert.equal(hasProblems(batch({ invalidRows: 0, failedRows: 0 })), false);
});

test("product list: Export CSV is shown only with the export permission and sends the server-checked request", () => {
  const list = read("app/admin/products/_components/ProductsComp/index.tsx");
  assert.match(list, /deriveProductImportAccess\(hasPermission\)/);
  assert.match(list, /canExport && \([\s\S]{0,200}Export CSV/);
  assert.match(list, /<ProductExportModal/);
  const modal = read("app/admin/products/_components/ProductsComp/ProductExportModal.tsx");
  assert.match(modal, /buildExportRequest/);
  assert.match(modal, /Selected products/);
  assert.match(modal, /role="alert"/); // error state
  assert.match(modal, /loading: busy/); // loading state
  assert.match(modal, /disabled: busy \|\| empty/); // cannot export an empty selection
});

test("import page: field guide, tiles, error report and re-upload are wired; the old stock claim is gone", () => {
  const page = read("app/admin/products/bulk-upload/page.tsx");
  assert.match(page, /ProductCsvFieldGuide/);
  assert.match(page, /import-summary/);
  assert.match(page, /endpoints\.products\.import\.errorReport\(batch\.id\)/);
  assert.match(page, /Discard &amp; upload a corrected file/);
  assert.match(page, /outcomeText\(batch\)/);
  assert.doesNotMatch(page, /Becomes Inventory\.quantity/);
  assert.doesNotMatch(page, /Stock changes are recorded in the stock ledger/);
  // 12A-FIX: the stock wording is exact — no quantity or ledger change, a new variation only gets a zero-quantity row
  assert.match(page, /never changes an existing stock quantity or writes a stock movement/);
  assert.match(page, /zero-quantity inventory row/);
  assert.doesNotMatch(page, /Stock is never changed by an import/);
  assert.match(page, /Download template/);
  assert.match(page, /Download sample/);
  const guide = read("app/admin/products/bulk-upload/ProductCsvFieldGuide.tsx");
  assert.match(guide, /productImportService\.fieldGuide/);
  assert.match(guide, /Spin/); // loading
  assert.match(guide, /could not be loaded/); // error
  // 12A-FIX: the guide shows the specification-attribute rules and the size-chart / specification names
  assert.match(guide, /data\.rules\.specifications/);
  assert.match(guide, /ref\.sizeCharts/);
  assert.match(guide, /ref\.specificationAttributes/);
  const svc = read("services/bulkUploadService.ts");
  assert.match(svc, /specifications: string\[\]/);
  assert.match(svc, /sizeCharts: string\[\]/);
});

test("endpoints and service point at the real backend routes", () => {
  const ep = read("lib/endpoints.ts");
  assert.match(ep, /export: "\/v1\/products\/bulk-upload\/export"/);
  assert.match(ep, /errorReport: \(id: string\) => `\/v1\/products\/bulk-upload\/imports\/\$\{id\}\/error-report\.csv`/);
  assert.match(ep, /fieldGuide: "\/v1\/products\/bulk-upload\/field-guide"/);
  const svc = read("services/bulkUploadService.ts");
  assert.match(svc, /clientApi\.post\(endpoints\.products\.export, body, \{ responseType: "blob" \}\)/);
});
