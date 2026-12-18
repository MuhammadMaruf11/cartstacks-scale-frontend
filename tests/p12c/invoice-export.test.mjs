// Run with: node --test tests/p12c/invoice-export.test.mjs
// PHASE 12CC - invoice export from All Orders AND Invoice Management: the selection model (across pages, filters, "all matching"),
// the request both pages send, the way server answers are read, and how each page is wired to the ONE shared dialog / service.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  EXPORT_MAX_INVOICES, PREVIEW_MAX_INVOICES, emptySelection, filterKeyOf, setSelectedIds, selectAllMatching, leaveAllMatching, reconcileOnFilterChange,
  selectedCount, selectionSummary, buildExportRequest, previewIds, newRequestId, allowedFormats, canExportInvoices, groupProblems, problemLabel,
  checkHeadline, parseExportError, outcomeFromHeaders, outcomeText, fileNameFromDisposition, defaultFileName, FORMAT_LABEL,
} from "../../src/lib/invoiceExport.ts";
import { buildInvoiceExportFilter, buildInvoiceParams, exportFilterIdentity, initialListState, applyFilterChange } from "../../src/lib/invoiceList.ts";

import { norm, callArgs, stripComments } from "../_lib/source.mjs";
const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const ids = (n, from = 1) => Array.from({ length: n }, (_, i) => `id${from + i}`);
const has = (...keys) => (k) => keys.includes(k);

// ------------------------------------------------------------------------------------------------ selection across pages
test("selection: ticking rows on several pages keeps every id exactly once (no duplicates, none lost)", () => {
  const fk = filterKeyOf({ status: "CONFIRMED" });
  let sel = emptySelection();
  // page 1: tick 3, page 2: table returns the preserved keys + new ones, page 1 again: un-tick one
  sel = setSelectedIds(sel, ["id1", "id2", "id3"], fk).selection;
  sel = setSelectedIds(sel, ["id1", "id2", "id3", "id21", "id22"], fk).selection;
  sel = setSelectedIds(sel, ["id1", "id3", "id21", "id22", "id3"], fk).selection; // un-tick id2, a repeated key
  assert.deepEqual(sel.ids, ["id1", "id3", "id21", "id22"]);
  assert.equal(selectedCount(sel, 999), 4);
});

test("selection: numeric keys from the table are normalised to strings", () => {
  assert.deepEqual(setSelectedIds(emptySelection(), [1, "1", 2], "k").selection.ids, ["1", "2"]);
});

test("selection: more than one export holds is refused and the previous selection is kept", () => {
  const sel = setSelectedIds(emptySelection(), ids(5), "k").selection;
  const r = setSelectedIds(sel, ids(EXPORT_MAX_INVOICES + 1), "k");
  assert.equal(r.refused, true);
  assert.deepEqual(r.selection.ids, ids(5));
  assert.equal(setSelectedIds(sel, ids(EXPORT_MAX_INVOICES), "k").refused, false);
});

test("selection: changing a filter drops an id selection AND an all-matching selection; the same filter keeps it", () => {
  const a = filterKeyOf({ status: "CONFIRMED", search: "x" });
  const b = filterKeyOf({ search: "x", status: "CONFIRMED", platform: "" }); // key order / empty values do not matter
  assert.equal(a, b);
  const picked = setSelectedIds(emptySelection(), ids(3), a).selection;
  assert.deepEqual(reconcileOnFilterChange(picked, b).ids, ids(3));
  assert.deepEqual(reconcileOnFilterChange(picked, filterKeyOf({ status: "SHIPPED" })), emptySelection());
  const all = selectAllMatching(emptySelection(), a, 120).selection;
  assert.equal(all.allMatching, true);
  assert.deepEqual(reconcileOnFilterChange(all, filterKeyOf({ status: "SHIPPED" })), emptySelection());
  assert.deepEqual(reconcileOnFilterChange(emptySelection(), a), emptySelection());
});

test("selection: paging and sorting are not part of the filter identity (selection survives them)", () => {
  let s = initialListState();
  s = applyFilterChange(s, { paymentStatus: "PAID", sortBy: "total", sortOrder: "asc" });
  const f1 = exportFilterIdentity(buildInvoiceExportFilter(s));
  const f2 = exportFilterIdentity(buildInvoiceExportFilter({ ...s, page: 7, pageSize: 100, sortBy: "createdAt", sortOrder: "desc" }));
  assert.equal(filterKeyOf(f1), filterKeyOf(f2));
  assert.notEqual(filterKeyOf(f1), filterKeyOf(exportFilterIdentity(buildInvoiceExportFilter({ ...s, paymentStatus: "UNPAID" }))));
});

test("all matching: allowed only when the total fits one export; never from an unknown or zero total", () => {
  assert.equal(selectAllMatching(emptySelection(), "k", EXPORT_MAX_INVOICES).refused, false);
  assert.equal(selectAllMatching(emptySelection(), "k", EXPORT_MAX_INVOICES + 1).refused, true);
  assert.equal(selectAllMatching(emptySelection(), "k", 0).refused, true);
  assert.equal(selectAllMatching(emptySelection(), "k", undefined).refused, true);
});

test("all matching: un-ticking a row leaves all-matching and keeps this page's other rows, as explicit ids", () => {
  const all = selectAllMatching(emptySelection(), "k", 60).selection;
  const page = ids(20);
  const next = leaveAllMatching(all, page, page.filter((x) => x !== "id5"), "k");
  assert.equal(next.allMatching, false);
  assert.equal(next.ids.length, 19);
  assert.ok(!next.ids.includes("id5"));
});

// ------------------------------------------------------------------------------------------------ counts (selected AND matching)
test("counts: the sentence always shows selected AND matching, and never implies the rest is selected", () => {
  const picked = setSelectedIds(emptySelection(), ids(20), "k").selection;
  const s = selectionSummary(picked, 137, "order");
  assert.equal(s.selected, 20);
  assert.equal(s.matching, 137);
  assert.match(s.text, /20 orders selected/);
  assert.match(s.text, /137 orders match the current filters/);
  assert.match(s.text, /the other 117 are NOT selected/);
  assert.equal(s.canSelectAllMatching, true);
  const all = selectionSummary(selectAllMatching(picked, "k", 137).selection, 137, "order");
  assert.equal(all.selected, 137);
  assert.match(all.text, /all of them are selected/);
  assert.equal(all.canSelectAllMatching, false);
  assert.equal(selectionSummary(emptySelection(), 1, "invoice").text.startsWith("0 invoices selected"), true);
  assert.equal(selectionSummary(picked, undefined, "order").matching, null);
});

test("counts: when more match than one export holds, 'select all' is not offered and the page can say why", () => {
  const s = selectionSummary(emptySelection(), EXPORT_MAX_INVOICES + 40, "invoice");
  assert.equal(s.canSelectAllMatching, false);
  assert.equal(s.matchingTooMany, true);
});

// ------------------------------------------------------------------------------------------------ the request
test("request: selected rows send ids only; all-matching sends the filter + the count the user saw, never both", () => {
  const picked = setSelectedIds(emptySelection(), ["a", "b", "a"], "k").selection;
  const r1 = buildExportRequest({ source: "ORDERS", selection: picked, filter: { status: "CONFIRMED" }, matchingTotal: 99, format: "SEPARATE_ZIP" });
  assert.deepEqual(r1, { source: "ORDERS", format: "SEPARATE_ZIP", ids: ["a", "b"] });
  const all = selectAllMatching(emptySelection(), "k", 99).selection;
  const r2 = buildExportRequest({ source: "ORDERS", selection: all, filter: { status: "CONFIRMED", search: "", platform: undefined }, matchingTotal: 99, format: "PRINT", requestId: "r1" });
  assert.deepEqual(r2, { source: "ORDERS", format: "PRINT", filter: { status: "CONFIRMED" }, expectedTotal: 99, requestId: "r1" });
  assert.ok(!("ids" in r2));
});

test("request: template, paper, acknowledgement and request id are sent only when set", () => {
  const sel = setSelectedIds(emptySelection(), ["a"], "k").selection;
  const bare = buildExportRequest({ source: "INVOICES", selection: sel, filter: {}, format: "COMBINED_PDF" });
  assert.deepEqual(Object.keys(bare).sort(), ["format", "ids", "source"]);
  const full = buildExportRequest({ source: "INVOICES", selection: sel, filter: {}, format: "COMBINED_PDF", templateId: "MARKETPLACE_SUMMARY", paper: "A5", requestId: "x", acknowledgeSkipped: true });
  assert.equal(full.templateId, "MARKETPLACE_SUMMARY");
  assert.equal(full.paper, "A5");
  assert.equal(full.acknowledgeSkipped, true);
});

test("request: both pages build the same body for the same selection (only `source` differs)", () => {
  const sel = setSelectedIds(emptySelection(), ["a", "b"], "k").selection;
  const o = buildExportRequest({ source: "ORDERS", selection: sel, filter: {}, format: "COMBINED_PDF", templateId: "STANDARD_INVOICE", paper: "A4" });
  const i = buildExportRequest({ source: "INVOICES", selection: sel, filter: {}, format: "COMBINED_PDF", templateId: "STANDARD_INVOICE", paper: "A4" });
  assert.deepEqual({ ...o, source: "x" }, { ...i, source: "x" });
});

test("request: the invoice page's all-matching filter is the list's own params minus paging", () => {
  let s = initialListState();
  s = applyFilterChange(s, { search: "  BK-1  ", paymentStatus: "PAID", orderStatus: "COMPLETED", platform: "Daraz", dateFrom: "2026-11-01", dateTo: "2026-11-30", sortBy: "total", sortOrder: "asc" });
  s = { ...s, page: 4, pageSize: 50 };
  const list = buildInvoiceParams(s);
  const exp = buildInvoiceExportFilter(s);
  assert.ok(!("page" in exp) && !("limit" in exp));
  for (const [k, v] of Object.entries(exp)) assert.equal(String(list[k]), v, k);
  assert.deepEqual(Object.keys(exp).sort(), ["dateFrom", "dateTo", "orderStatus", "paymentStatus", "platform", "search", "sortBy", "sortOrder"]);
  assert.equal(exp.search, "BK-1");
});

test("preview: at most PREVIEW_MAX ids, from the explicit selection or the visible page; nothing selected = nothing to preview", () => {
  assert.equal(previewIds(setSelectedIds(emptySelection(), ids(30), "k").selection, []).length, PREVIEW_MAX_INVOICES);
  assert.deepEqual(previewIds(selectAllMatching(emptySelection(), "k", 50).selection, ids(20)), ids(PREVIEW_MAX_INVOICES));
  assert.equal(previewIds(emptySelection(), []), null);
});

test("request ids: a new id every time", () => {
  assert.notEqual(newRequestId(), newRequestId());
});

// ------------------------------------------------------------------------------------------------ permissions shown
test("permissions: formats offered per page; Print needs the print keys, nothing without export + view", () => {
  assert.deepEqual(allowedFormats("ORDERS", has("invoices.export", "orders.view")), ["COMBINED_PDF", "SEPARATE_ZIP"]);
  assert.deepEqual(allowedFormats("ORDERS", has("invoices.export", "orders.view", "invoices.print")), ["COMBINED_PDF", "SEPARATE_ZIP"], "orders.print is also needed");
  assert.deepEqual(allowedFormats("ORDERS", has("invoices.export", "orders.view", "invoices.print", "orders.print")), ["COMBINED_PDF", "SEPARATE_ZIP", "PRINT"]);
  assert.deepEqual(allowedFormats("INVOICES", has("invoices.export", "invoices.view", "invoices.print")), ["COMBINED_PDF", "SEPARATE_ZIP", "PRINT"]);
  assert.deepEqual(allowedFormats("INVOICES", has("invoices.view")), []);
  assert.deepEqual(allowedFormats("ORDERS", has("invoices.export")), []);
  assert.equal(canExportInvoices("INVOICES", has("invoices.export", "invoices.view")), true);
  assert.equal(canExportInvoices("INVOICES", has()), false);
});

// ------------------------------------------------------------------------------------------------ answers
test("answers: the server's problem list is grouped with labels, biggest first", () => {
  const p = [
    { id: "1", orderNumber: "A", invoiceNumber: null, code: "NOT_INVOICEABLE", reason: "r" },
    { id: "2", orderNumber: "B", invoiceNumber: null, code: "ORDER_DELETED", reason: "r" },
    { id: "3", orderNumber: "C", invoiceNumber: null, code: "NOT_INVOICEABLE", reason: "r" },
  ];
  assert.deepEqual(groupProblems(p).map((g) => [g.code, g.count]), [["NOT_INVOICEABLE", 2], ["ORDER_DELETED", 1]]);
  assert.equal(problemLabel("NOT_INVOICEABLE"), "Not invoiceable yet");
  assert.equal(problemLabel("SOMETHING_NEW"), "SOMETHING_NEW");
});

test("answers: the headline states both counts and what will be issued, and never hides skipped records", () => {
  const t = checkHeadline({ requested: 10, exportable: 7, willIssue: 2, skipped: 3, matching: 10, mode: "ids" }, "order");
  assert.match(t, /10 orders selected/);
  assert.match(t, /7 invoices can be exported; 3 cannot/);
  assert.match(t, /2 invoices will be issued now/);
  assert.match(checkHeadline({ requested: 55, exportable: 55, willIssue: 0, skipped: 0, matching: 55, mode: "filter" }, "invoice"), /55 invoices match the current filters\. All 55 invoices can be exported/);
});

test("errors: every server code the dialog must act on is recognised, with its structured fields", () => {
  const problems = [{ id: "o2", orderNumber: "BK-2", invoiceNumber: null, code: "NOT_INVOICEABLE", reason: "Pending" }];
  const a = parseExportError(409, { code: "PROBLEMS_UNACKNOWLEDGED", message: "1 of 2 records cannot be exported.", problems });
  assert.equal(a.kind, "PROBLEMS");
  assert.deepEqual(a.problems, problems);
  const b = parseExportError(409, { code: "SELECTION_CHANGED", message: "changed", expected: 8, actual: 10 });
  assert.deepEqual([b.kind, b.expected, b.actual], ["SELECTION_CHANGED", 8, 10]);
  assert.equal(parseExportError(409, { code: "EXPORT_IN_PROGRESS", message: "running" }).kind, "IN_PROGRESS");
  assert.equal(parseExportError(429, { code: "EXPORT_BUSY", message: "busy" }).kind, "BUSY");
  assert.equal(parseExportError(422, { code: "NOTHING_EXPORTED", message: "none" }).kind, "NOTHING");
  assert.equal(parseExportError(403, { message: "PERMISSION_DENIED: missing [invoices.export]" }).kind, "FORBIDDEN");
  assert.equal(parseExportError(500, { message: "boom" }).message, "boom");
  assert.equal(parseExportError(undefined, undefined).kind, "OTHER");
  // legacy nested body shape ({ message: { code, problems } }) is read too
  assert.equal(parseExportError(409, { message: { code: "PROBLEMS_UNACKNOWLEDGED", message: "m", problems } }).problems.length, 1);
});

test("outcome: read from the X-Export-* headers; garbled headers never invent a success", () => {
  const o = outcomeFromHeaders({ "x-export-requested": "10", "x-export-included": "8", "x-export-issued": "3", "x-export-skipped": "2", "x-export-replay": "0" }, 0);
  assert.deepEqual(o, { requested: 10, included: 8, issued: 3, skipped: 2, replay: false });
  assert.equal(outcomeText(o, "COMBINED_PDF"), "Exported 8 invoices of 10 (3 issued now). 2 skipped - see the report.");
  assert.equal(outcomeText({ requested: 1, included: 1, issued: 0, skipped: 0, replay: false }, "PRINT"), "Sent to print 1 invoice.");
  assert.deepEqual(outcomeFromHeaders({ "x-export-included": "abc" }, 5), { requested: 5, included: 0, issued: 0, skipped: 0, replay: false });
  assert.equal(outcomeFromHeaders({ "x-export-replay": "1" }, 1).replay, true);
});

test("file names: taken from Content-Disposition, never a path", () => {
  assert.equal(fileNameFromDisposition('attachment; filename="invoices-202611270530.zip"', "x.zip"), "invoices-202611270530.zip");
  assert.equal(fileNameFromDisposition('attachment; filename="../evil.pdf"', "x.pdf"), "x.pdf");
  assert.equal(fileNameFromDisposition(undefined, "x.pdf"), "x.pdf");
  assert.equal(defaultFileName("SEPARATE_ZIP"), "invoices.zip");
  assert.equal(defaultFileName("PRINT"), "invoices.pdf");
  assert.deepEqual(Object.keys(FORMAT_LABEL), ["COMBINED_PDF", "SEPARATE_ZIP", "PRINT"]);
});

// ------------------------------------------------------------------------------------------------ wiring (both entry points, one dialog, one service)
test("wiring: BOTH pages open the SAME dialog and the dialog talks only to the shared export service", () => {
  const orders = read("src/app/admin/sales/_components/OrderComp/index.tsx");
  const invoices = read("src/app/admin/sales/_components/InvoiceComp/index.tsx");
  const modal = read("src/components/admin/invoice-export/InvoiceExportModal.tsx");
  assert.match(orders, /<InvoiceExportModal[\s\S]*?source="ORDERS"/);
  assert.match(invoices, /<InvoiceExportModal[\s\S]*?source="INVOICES"/);
  assert.match(modal, /invoiceExportService\.check\(/);
  assert.match(modal, /invoiceExportService\.download\(/);
  assert.match(modal, /invoiceExportService\.preview\(/);
  assert.doesNotMatch(modal, /printService|invoiceService|downloadPdf/);
  const svc = read("src/services/invoiceExportService.ts");
  for (const e of ["invoiceExport.check", "invoiceExport.download", "invoiceExport.preview"]) assert.ok(svc.includes(e), e);
  const ep = read("src/lib/endpoints.ts");
  assert.match(ep, /check: "\/v1\/invoice-export\/check"/);
  assert.match(ep, /download: "\/v1\/invoice-export\/download"/);
});

test("wiring: All Orders offers selected export (menu) AND all-matching export (button), filtered by the same filter as the list", () => {
  const orders = read("src/app/admin/sales/_components/OrderComp/index.tsx");
  assert.match(orders, /Export invoices \(selected\)/);
  assert.match(orders, /Export invoices — all/);
  assert.match(orders, /selection: \{ ids: \[\], allMatching: true, filterKey: null \}/);
  assert.match(orders, /filter=\{exportFilter\}/);
  assert.match(orders, /matchingTotal=\{matchingTotal\}/);
  assert.match(orders, /allowedFormats\("ORDERS", hasPermission\)/);
  assert.match(orders, /matchingTotal > EXPORT_MAX_INVOICES/); // too many matches: disabled with the reason
  assert.match(orders, /n\} selected/); // selected count
  assert.match(orders, /match the current filters/); // total matching count
});

test("wiring: Invoice Management has row selection across pages, a selected / matching bar, and combined / ZIP / print actions", () => {
  const inv = read("src/app/admin/sales/_components/InvoiceComp/index.tsx");
  assert.match(inv, /rowSelection=\{rowSelection\}/);
  assert.match(inv, /preserveSelectedRowKeys: true/);
  assert.match(inv, /reconcileOnFilterChange\(s, filterKey\)/);
  assert.match(inv, /match the current filters/);
  assert.match(inv, /Select all \{meta\.total\} matching/);
  for (const f of ["COMBINED_PDF", "SEPARATE_ZIP", "PRINT"]) assert.ok(inv.includes(`format: "${f}"`), f);
  assert.match(inv, /allowedFormats\("INVOICES", hasPermission\)/);
  assert.match(inv, /buildInvoiceExportFilter/);
});

test("wiring: single invoice preview / download / print use the server PDF (same renderer as the bulk export), not a client copy", () => {
  const inv = stripComments(read("src/app/admin/sales/_components/InvoiceComp/index.tsx"));
  const n = norm(inv);
  // preview: POST /invoice-export/preview through the export service, rendered in an iframe from the returned blob URL
  assert.match(n, /invoiceExportService\.preview\(buildExportRequest\(\{/);
  assert.match(n, /<iframe title="Invoice PDF preview" src=\{pdf\.url\}/);
  // download / print: same service, same request builder, one id, chosen format - read from the real call arguments
  const formats = callArgs(inv, "singleExport").map((a) => a[a.length - 1]);
  assert.ok(formats.includes('"PRINT"') && formats.includes('"COMBINED_PDF"'), `singleExport formats: ${formats.join(", ")}`);
  assert.match(n, /invoiceExportService\.download\(buildExportRequest\(\{[^}]*selection: \{ ids: \[id\], allMatching: false, filterKey: null \}/);
  assert.match(n, /if \(format === "PRINT"\) printPdfBlob\(out\.blob\); else saveBlob\(/);
  // no client-side copy of the invoice is rendered or printed any more
  assert.doesNotMatch(inv, /InvoiceTemplate|InvoicePrintRoot|printInvoice|window\.print\(\)/);
});

test("wiring: the dialog never skips silently (acknowledgement), freezes the filter, re-checks a changed count, and sends one request id per click", () => {
  const modal = read("src/components/admin/invoice-export/InvoiceExportModal.tsx");
  assert.match(modal, /will NOT be exported/);
  assert.match(modal, /I understand these/);
  assert.match(modal, /acknowledgeSkipped: mustAck && ack/);
  assert.match(modal, /const \[filter\] = useState\(liveFilter\)/);
  assert.match(modal, /SELECTION_CHANGED/);
  assert.match(modal, /requestId\.current/);
  assert.match(modal, /if \(running\.current \|\| !canRun\) return;/); // a double click cannot start two runs
  assert.match(modal, /Nothing was issued or logged/);
  assert.match(modal, /PROBLEMS/);
});
