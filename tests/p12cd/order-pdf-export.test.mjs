// Run with: node --test tests/p12cd/order-pdf-export.test.mjs
// PHASE 12CD - All Orders PDF export (frontend): the request the page sends (selected ids across pages, "all matching" filters that never
// carry a page), permissions shown, the column / width rules mirrored from the server, how server answers are read, and how
// All Orders is wired to the ONE dialog / service (separate from invoice generation).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildPdfRequest, cleanFilter, canExportOrdersPdf, canExportInternalFields, defaultColumnsFor, toggleColumn, columnsForSwitch, groupColumns, fitReport, columnsProblem,
  checkHeadline, parsePdfError, outcomeFromHeaders, outcomeText, fileNameFromDisposition, selectionText, problemLabel, newRequestId, EXPORT_FILTER_KEYS,
} from "../../src/lib/orderPdfExport.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const has = (...keys) => (k) => keys.includes(k);
const col = (key, label, group, minWidth, internal) => ({ key, label, group, minWidth, ...(internal ? { internal } : {}) });

// what GET /orders-pdf-export/options returns (shape only; the real catalogue is the server's)
const options = {
  papers: ["A4", "A3", "LETTER", "LEGAL"],
  orientations: ["portrait", "landscape"],
  usable: { "A4:portrait": 539, "A4:landscape": 786, "A3:portrait": 785, "A3:landscape": 1134 },
  maxSelectedIds: 5000, previewMaxOrders: 10, canExportInternal: false,
  layouts: [
    { id: "COMPACT", label: "Compact Order List", description: "d", defaultOrientation: "portrait", maxOrders: 5000, lockedColumns: [], defaultColumns: ["orderNumber", "date", "customerName", "total"],
      columns: [col("orderNumber", "Order no.", "Order", 64), col("date", "Date", "Order", 58), col("customerName", "Customer", "Customer", 62), col("address", "Delivery address", "Delivery", 100), col("products", "Products", "Items", 110), col("total", "Total", "Amounts", 52), col("createdBy", "Created by", "Internal", 56, true)] },
    { id: "DETAILED", label: "Detailed Order Report", description: "d", defaultOrientation: "portrait", maxOrders: 1500, lockedColumns: ["orderNumber"], defaultColumns: ["orderNumber", "customerName", "itemProduct", "itemQuantity", "total"],
      columns: [col("orderNumber", "Order no.", "Order", 64), col("customerName", "Customer", "Customer", 62), col("itemProduct", "Product", "Items", 110), col("itemQuantity", "Qty", "Items", 26), col("total", "Total", "Amounts", 52)] },
    { id: "ITEM_WISE", label: "Item-wise", description: "d", defaultOrientation: "landscape", maxOrders: 5000, lockedColumns: [], defaultColumns: ["orderNumber", "itemProduct", "itemQuantity"],
      columns: [col("orderNumber", "Order no.", "Order", 64), col("itemProduct", "Product", "Items", 110), col("itemQuantity", "Qty", "Items", 26)] },
  ],
};

// ------------------------------------------------------------------------------------------------ request
test("selected orders: ids from several pages are sent once each, with the list's sort, and no filter", () => {
  const body = buildPdfRequest({ selection: { kind: "ids", ids: ["a", "b", "c", "a"] }, sort: { sortBy: "total", sortOrder: "asc" }, layout: "COMPACT", columns: ["orderNumber", "total", "total"] });
  assert.deepEqual(body, { layout: "COMPACT", ids: ["a", "b", "c"], sortBy: "total", sortOrder: "asc", columns: ["orderNumber", "total"] });
  assert.ok(!("filter" in body) && !("expectedTotal" in body));
});

test("all matching: sends the FILTERS and the count the user saw - never a page, a limit or ids", () => {
  const filter = { search: " Rafi ", status: "CONFIRMED", platform: "Daraz", dateFrom: "2026-11-01", page: 4, limit: 20, sortBy: "total", sku: "", junk: "x" };
  const body = buildPdfRequest({ selection: { kind: "filter", filter, matchingTotal: 137 }, layout: "ITEM_WISE", orientation: "landscape", paper: "A3", intent: "PRINT", requestId: "r1" });
  assert.deepEqual(body.filter, { search: "Rafi", status: "CONFIRMED", platform: "Daraz", dateFrom: "2026-11-01" });
  assert.equal(body.expectedTotal, 137);
  assert.ok(!("ids" in body) && !("page" in body) && !("limit" in body) && !("page" in body.filter) && !("limit" in body.filter));
  assert.deepEqual([body.orientation, body.paper, body.intent, body.requestId], ["landscape", "A3", "PRINT", "r1"]);
});

test("filters: exactly the All Orders list filters are allowed through; blank values and unknown keys are dropped", () => {
  assert.deepEqual([...EXPORT_FILTER_KEYS].sort(), ["dateFrom", "dateTo", "paymentMethod", "paymentStatus", "platform", "search", "sku", "source", "sourcePlatform", "status"]);
  assert.deepEqual(cleanFilter({ status: "", search: "  ", platform: "X", other: "y" }), { platform: "X" });
  assert.deepEqual(cleanFilter(null), {});
});

test("pagination: the export request is identical whichever page the list is on", () => {
  const filter = { status: "PENDING" };
  const a = buildPdfRequest({ selection: { kind: "filter", filter: { ...filter, page: 1 }, matchingTotal: 90 }, layout: "COMPACT" });
  const b = buildPdfRequest({ selection: { kind: "filter", filter: { ...filter, page: 5, limit: 100 }, matchingTotal: 90 }, layout: "COMPACT" });
  assert.deepEqual(a, b);
});

test("optional settings are omitted when unset, the title is trimmed and bounded, acknowledge is only sent when true", () => {
  const body = buildPdfRequest({ selection: { kind: "ids", ids: ["a"] }, layout: "COMPACT", title: `  ${"x".repeat(200)}  `, groupItems: false, includeTotals: true, acknowledgeSkipped: false });
  assert.equal(body.title.length, 120);
  assert.equal(body.groupItems, false);
  assert.equal(body.includeTotals, true);
  assert.ok(!("acknowledgeSkipped" in body) && !("orientation" in body) && !("paper" in body) && !("columns" in body));
  assert.equal(buildPdfRequest({ selection: { kind: "ids", ids: ["a"] }, layout: "COMPACT", acknowledgeSkipped: true }).acknowledgeSkipped, true);
  assert.notEqual(newRequestId(), newRequestId());
});

// ------------------------------------------------------------------------------------------------ permissions
test("permissions (display only): orders.view AND orders.export; internal fields need orders.export_internal on top", () => {
  assert.equal(canExportOrdersPdf(has("orders.view", "orders.export")), true);
  assert.equal(canExportOrdersPdf(has("orders.export")), false);
  assert.equal(canExportOrdersPdf(has("orders.view")), false);
  assert.equal(canExportOrdersPdf(has("orders.view", "invoices.export", "orders.print")), false, "invoice / print rights do not open the PDF export");
  assert.equal(canExportInternalFields(has("orders.view", "orders.export")), false);
  assert.equal(canExportInternalFields(has("orders.view", "orders.export", "orders.export_internal")), true);
});

// ------------------------------------------------------------------------------------------------ columns
test("columns: defaults come from the server's layout; switching layout resets to that layout's defaults", () => {
  assert.deepEqual(defaultColumnsFor(options, "COMPACT"), ["orderNumber", "date", "customerName", "total"]);
  assert.deepEqual(columnsForSwitch(options, "ITEM_WISE"), ["orderNumber", "itemProduct", "itemQuantity"]);
  const noDash = { ...options, layouts: options.layouts.map((l) => (l.id === "COMPACT" ? { ...l, defaultColumns: [...l.defaultColumns, "createdBy"], columns: l.columns.filter((c) => !c.internal) } : l)) };
  assert.ok(!defaultColumnsFor(noDash, "COMPACT").includes("createdBy"), "a column the caller may not use is never defaulted");
});

test("columns: toggling keeps catalogue order; a locked column cannot be removed", () => {
  assert.deepEqual(toggleColumn(options, "COMPACT", ["orderNumber", "total"], "date"), ["orderNumber", "date", "total"]);
  assert.deepEqual(toggleColumn(options, "COMPACT", ["orderNumber", "date", "total"], "date"), ["orderNumber", "total"]);
  assert.deepEqual(toggleColumn(options, "DETAILED", ["orderNumber", "customerName"], "orderNumber"), ["orderNumber", "customerName"]);
  assert.deepEqual(toggleColumn(options, "DETAILED", ["customerName"], "total"), ["orderNumber", "customerName", "total"], "locked column is re-added");
  assert.deepEqual(groupColumns(options.layouts[0].columns).map((g) => g.group), ["Order", "Customer", "Delivery", "Items", "Amounts", "Internal"]);
});

test("width: mirrors the server rule - warns before the server would refuse (TOO_WIDE)", () => {
  assert.deepEqual(fitReport(options, "COMPACT", ["orderNumber", "date", "customerName", "total"], "A4", "portrait"), { fits: true, needed: 236, available: 539 });
  const wide = ["orderNumber", "date", "customerName", "address", "products", "total", "createdBy"]; // 502 pt of minimum widths
  assert.deepEqual(fitReport(options, "COMPACT", wide, "A4", "portrait"), { fits: true, needed: 502, available: 539 });
  const narrow = { ...options, usable: { ...options.usable, "A4:portrait": 400 } };
  const f = fitReport(narrow, "COMPACT", wide, "A4", "portrait");
  assert.deepEqual(f, { fits: false, needed: 502, available: 400 });
  assert.match(columnsProblem(narrow, "COMPACT", wide, "A4", "portrait") ?? "", /need 502 pt but the page has 400 pt\. Choose landscape, a larger paper or fewer columns/);
  assert.equal(columnsProblem(options, "COMPACT", ["orderNumber", "address", "products", "customerName", "total"], "A4", "landscape"), null);
  assert.equal(columnsProblem(options, "COMPACT", [], "A4", "portrait"), "Choose at least one column.");
  // the detailed report only fits its ITEM columns in a table
  assert.equal(fitReport(options, "DETAILED", ["orderNumber", "customerName", "itemProduct", "itemQuantity", "total"], "A4", "portrait").needed, 136);
  assert.match(columnsProblem(options, "ITEM_WISE", ["orderNumber"], "A4", "landscape") ?? "", /at least one item column/);
});

// ------------------------------------------------------------------------------------------------ answers
test("server errors become actions: problems to acknowledge, a changed count, busy, forbidden, columns", () => {
  const problems = [{ id: "o1", orderNumber: "BK-1", code: "ORDER_DELETED", reason: "In Deleted Orders." }];
  assert.deepEqual(parsePdfError(409, { code: "PROBLEMS_UNACKNOWLEDGED", message: "1 order cannot be exported.", problems }), { kind: "PROBLEMS", message: "1 order cannot be exported.", problems });
  const ch = parsePdfError(409, { code: "SELECTION_CHANGED", message: "changed", expected: 25, actual: 30 });
  assert.deepEqual([ch.kind, ch.expected, ch.actual], ["SELECTION_CHANGED", 25, 30]);
  assert.equal(parsePdfError(409, { code: "EXPORT_IN_PROGRESS", message: "m" }).kind, "IN_PROGRESS");
  assert.equal(parsePdfError(429, { message: "busy" }).kind, "BUSY");
  assert.equal(parsePdfError(403, { code: "NO_PERMISSION", message: "Exporting orders needs: orders.export." }).kind, "FORBIDDEN");
  assert.equal(parsePdfError(403, { code: "COLUMN_FORBIDDEN", message: "x" }).kind, "FORBIDDEN");
  assert.equal(parsePdfError(400, { code: "TOO_WIDE", message: "x" }).kind, "COLUMNS");
  assert.equal(parsePdfError(400, { code: "TOO_MANY", message: "x" }).kind, "TOO_MANY");
  assert.equal(parsePdfError(400, { code: "NOTHING_TO_EXPORT", message: "x" }).kind, "NOTHING");
  assert.equal(parsePdfError(500, undefined).message, "Could not export the orders.");
  // Nest wraps a thrown body as { message: {...} } in some paths: both shapes are read
  assert.equal(parsePdfError(409, { message: { code: "SELECTION_CHANGED", message: "inner", expected: 1, actual: 2 } }).actual, 2);
});

test("headline never implies the visible page is what is exported, and states the cap", () => {
  const base = { mode: "filter", requested: 0, matching: 137, exportable: 137, skipped: 0, maxOrders: 5000 };
  assert.match(checkHeadline(base), /137 orders match the current filters: every one of them.*not just the page/);
  assert.match(checkHeadline({ ...base, matching: 6000 }), /at most 5000/);
  assert.match(checkHeadline({ mode: "ids", requested: 5, matching: 5, exportable: 3, skipped: 2, maxOrders: 5000 }), /3 orders can be exported; 2 cannot/);
  assert.match(checkHeadline({ mode: "ids", requested: 1, matching: 1, exportable: 1, skipped: 0, maxOrders: 5000 }), /1 order selected\. All can be exported/);
  assert.equal(selectionText({ kind: "ids", ids: ["a"] }), "1 selected order");
  assert.equal(selectionText({ kind: "filter", filter: {}, matchingTotal: 137 }), "All 137 orders matching the current filters");
  assert.equal(problemLabel("ORDER_OFFLOADED"), "Order offloaded");
});

test("outcome: read from the response headers; garbled numbers fall back, never to a made-up success", () => {
  assert.deepEqual(outcomeFromHeaders({ "x-export-requested": "10", "x-export-included": "8", "x-export-skipped": "2" }, 0), { requested: 10, included: 8, skipped: 2 });
  assert.deepEqual(outcomeFromHeaders({ "x-export-included": "abc" }, 7), { requested: 7, included: 0, skipped: 0 });
  assert.equal(outcomeText({ requested: 10, included: 8, skipped: 2 }, "DOWNLOAD"), "Exported 8 orders of 10. 2 skipped.");
  assert.equal(outcomeText({ requested: 1, included: 1, skipped: 0 }, "PRINT"), "Sent to print 1 order.");
  assert.equal(fileNameFromDisposition('attachment; filename="orders-compact-20261127-1400.pdf"'), "orders-compact-20261127-1400.pdf");
  assert.equal(fileNameFromDisposition('attachment; filename="../evil.pdf"'), "orders.pdf");
  assert.equal(fileNameFromDisposition(undefined), "orders.pdf");
});

// ------------------------------------------------------------------------------------------------ wiring
const comp = read("src/app/admin/sales/_components/OrderComp/index.tsx");
const modal = read("src/components/admin/order-pdf-export/OrderPdfExportModal.tsx");
const service = read("src/services/orderPdfExportService.ts");
const endpoints = read("src/lib/endpoints.ts");

test("wiring: All Orders offers Export PDF for the selection AND for everything matching the filters, with the list's sort", () => {
  assert.match(comp, /OrderPdfExportModal/);
  assert.match(comp, /canExportOrdersPdf\(hasPermission\)/);
  assert.match(comp, /setPdfExport\(\{ kind: "ids", ids: selectedIds \}\)/);
  assert.match(comp, /setPdfExport\(\{ kind: "filter", filter: exportFilter, matchingTotal \}\)/);
  assert.match(comp, /sort=\{\{ sortBy: sort\.sortBy, sortOrder: sort\.sortOrder \}\}/);
  // the filter handed to the export is the very object the CSV export / invoice export use, built from the same state as the list query
  const filterBlock = comp.slice(comp.indexOf("const exportFilter = {"), comp.indexOf("const runExport"));
  for (const k of ["search", "status", "paymentStatus", "paymentMethod", "source", "sourcePlatform", "platform", "sku", "dateFrom", "dateTo"]) assert.match(filterBlock, new RegExp(`\\b${k}:`), k);
  assert.ok(!/\bpage\b|\blimit\b|pageSize/.test(filterBlock), "the export filter never carries paging");
  // a filter change clears the explicit selection (so a selection never refers to rows that are no longer in view)
  assert.match(comp, /const patch = [\s\S]{0,200}clearSelection\(\)/);
});

test("wiring: the PDF export button is shown only with the permission, and is disabled without orders / while loading", () => {
  const region = comp.slice(comp.indexOf('aria-label="Order PDF export"') - 200, comp.indexOf('aria-label="Invoice export"') > 0 ? comp.indexOf('aria-label="Invoice export"') : undefined);
  assert.match(region, /canPdf && view === "active"/);
  assert.match(region, /disabled=\{n === 0\}/);
  assert.match(region, /disabled=\{isFetching \|\| isError \|\| !matchingTotal\}/);
  assert.match(comp, /canSelect = canBulk \|\| canPrint \|\| invoiceFormats\.length > 0 \|\| canPdf/);
});

test("wiring: separate from invoice generation - no invoice endpoint, template, issuing or print log in the PDF export code", () => {
  const code = (modal + service).replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.ok(!/invoiceExport\b|endpoints\.invoice|endpoints\.print\b|issue|templateId|PrintTemplate/.test(code.replace(/printPdfBlob/g, "")), "no invoice / print-template plumbing");
  assert.match(service, /endpoints\.orderPdfExport\.(options|check|download|preview)/);
  assert.match(endpoints, /orderPdfExport: \{[\s\S]*?"\/v1\/orders-pdf-export\/options"[\s\S]*?"\/v1\/orders-pdf-export\/check"[\s\S]*?"\/v1\/orders-pdf-export\/download"[\s\S]*?"\/v1\/orders-pdf-export\/preview"/);
});

test("wiring: dialog takes layouts and columns from the server, checks first, previews with the real renderer, downloads and prints", () => {
  assert.match(modal, /orderPdfExportService\.options\(\)/);
  assert.match(modal, /orderPdfExportService\.check\(/);
  assert.match(modal, /orderPdfExportService\.preview\(/);
  assert.match(modal, /orderPdfExportService\.download\(/);
  assert.match(modal, /run\("PRINT"\)/);
  assert.match(modal, /run\("DOWNLOAD"\)/);
  assert.match(modal, /printPdfBlob\(out\.blob\)/);
  assert.match(modal, /saveBlob\(out\.blob, out\.fileName\)/);
  // selection is snapshotted when the dialog opens; a stale dry run answer is dropped; a click carries its own request id
  assert.match(modal, /useState<PdfSelection>\(liveSelection\)/);
  assert.match(modal, /seq !== checkSeq\.current/);
  assert.match(modal, /requestId: requestId\.current/);
  // skipped orders must be acknowledged; a changed count must be accepted
  assert.match(modal, /\(!mustAck \|\| ack\)/);
  assert.match(modal, /!check\.selectionChanged/);
  assert.match(modal, /!tooMany/);
});

test("wiring: previews and downloads use blob URLs / Authorization header: no token in a URL, preview URL is revoked", () => {
  assert.match(service, /responseType: "blob"/);
  assert.match(service, /URL\.createObjectURL/);
  assert.match(modal, /URL\.revokeObjectURL/);
  assert.ok(!/token/i.test(service.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "")), "no token plumbing in the service");
  assert.ok(!/\?[a-z]+=/i.test(endpoints.slice(endpoints.indexOf("orderPdfExport: {"), endpoints.indexOf("orderPdfExport: {") + 400)), "no query string in the export URLs");
  assert.match(service, /body instanceof Blob/); // error bodies of blob responses are read back
});
