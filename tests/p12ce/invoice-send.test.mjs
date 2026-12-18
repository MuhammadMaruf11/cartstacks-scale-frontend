// Run with: node --test tests/p12ce/invoice-send.test.mjs
// PHASE 12CE - bulk invoice sending + result reports: the request both pages send, honest wording of results (no fake success), retry /
// continuation / confirmation bookkeeping, permission display rules, the CSV reports, and how both pages wire the ONE dialog.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { norm, stripComments } from "../_lib/source.mjs";
import {
  SEND_MAX_RECORDS, buildSendRequest, canSendInvoices, retryIds, continuationIds, unknownIds, alreadySentIds, mergeResults, remapIds, invoiceIdsOf, summarise,
  sendHeadline, sendAlertType, checkHeadline, problemLabel, parseSendError, csvCell, sendResultsCsv, generateResultsCsv, exportProblemsCsv, reportFileName,
  OUTCOME_LABEL,
} from "../../src/lib/invoiceSend.ts";
import { EXPORT_MAX_INVOICES, emptySelection, setSelectedIds, selectAllMatching } from "../../src/lib/invoiceExport.ts";
import { deriveInvoiceAccess } from "../../src/lib/invoiceAccess.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const has = (...keys) => (k) => keys.includes(k);
const row = (id, outcome, over = {}) => ({ id, orderId: id, orderNumber: `BK-${id}`, invoiceId: `inv-${id}`, invoiceNumber: `INV-${id}`, outcome, code: null, reason: null, recipient: "a***@x.com", deliveryId: null, attempts: 1, retryable: false, issuedNow: false, sentAt: null, ...over });

// ------------------------------------------------------------------------------------------------ permissions (display only)
test("access: sending needs invoices.send AND the view permission of the page (orders.view / invoices.view)", () => {
  assert.equal(canSendInvoices("ORDERS", has("invoices.send", "orders.view")), true);
  assert.equal(canSendInvoices("ORDERS", has("invoices.send", "invoices.view")), false);
  assert.equal(canSendInvoices("INVOICES", has("invoices.send", "invoices.view")), true);
  assert.equal(canSendInvoices("INVOICES", has("invoices.send", "orders.view")), false);
  assert.equal(canSendInvoices("INVOICES", has("invoices.view", "invoices.export", "invoices.print", "invoices.manage")), false, "export / print / manage never imply send");
  assert.equal(canSendInvoices("ORDERS", has()), false);
});

test("access: invoice access model carries canSend next to the other keys without changing them", () => {
  const a = deriveInvoiceAccess(has("invoices.send", "invoices.view"));
  assert.equal(a.canSend, true);
  assert.equal(a.canExport, false);
  assert.equal(a.canManage, false);
  assert.equal(deriveInvoiceAccess(has("invoices.export")).canSend, false);
});

// ------------------------------------------------------------------------------------------------ request
test("request: selected ids are de-duplicated; no export-only fields (format, template, paper) are sent", () => {
  const b = buildSendRequest({ source: "ORDERS", selection: { ids: ["a", "b", "a"], allMatching: false, filterKey: null }, filter: { status: "CONFIRMED" }, requestId: "req-00000001" });
  assert.deepEqual(b, { source: "ORDERS", ids: ["a", "b"], requestId: "req-00000001" });
});

test("request: all matching sends the filter (empty values dropped) and the count the user saw, never ids", () => {
  const b = buildSendRequest({ source: "ORDERS", selection: { ids: [], allMatching: true, filterKey: "k" }, filter: { status: "CONFIRMED", search: "", platform: undefined }, matchingTotal: 42, requestId: "req-00000001" });
  assert.deepEqual(b.filter, { status: "CONFIRMED" });
  assert.equal(b.expectedTotal, 42);
  assert.ok(!("ids" in b));
  assert.ok(!("format" in b));
});

test("request: intent / resend / confirmUnknown / batchId are sent only when they differ from the default", () => {
  const sel = { ids: ["a"], allMatching: false, filterKey: null };
  assert.deepEqual(Object.keys(buildSendRequest({ source: "INVOICES", selection: sel, filter: {} })).sort(), ["ids", "source"]);
  const b = buildSendRequest({ source: "INVOICES", selection: sel, filter: {}, intent: "RETRY", resend: true, confirmUnknown: true, batchId: "batch-0001", requestId: "req-00000002" });
  assert.equal(b.intent, "RETRY");
  assert.equal(b.resend, true);
  assert.equal(b.confirmUnknown, true);
  assert.equal(b.batchId, "batch-0001");
  assert.ok(!("intent" in buildSendRequest({ source: "INVOICES", selection: sel, filter: {}, intent: "SEND" })));
});

test("request: the cap is the backend's and the selection model is the export's (500)", () => {
  assert.equal(SEND_MAX_RECORDS, 500);
  assert.equal(SEND_MAX_RECORDS, EXPORT_MAX_INVOICES);
  assert.equal(setSelectedIds(emptySelection(), Array.from({ length: 501 }, (_, i) => `i${i}`), "k").refused, true);
  assert.equal(selectAllMatching(emptySelection(), "k", 501).refused, true);
  assert.equal(selectAllMatching(emptySelection(), "k", 500).refused, false);
});

// ------------------------------------------------------------------------------------------------ results bookkeeping
const results = [
  row("1", "SENT"), row("2", "FAILED", { retryable: true }), row("3", "FAILED", { retryable: false, code: "REJECTED" }), row("4", "UNKNOWN"),
  row("5", "ALREADY_SENT"), row("6", "NOT_ATTEMPTED", { retryable: true }), row("7", "SKIPPED", { code: "NO_EMAIL" }), row("8", "IN_PROGRESS"),
];

test("follow-ups: retry only retryable failures; continuation only the not-attempted; unknown and already-sent need their own confirmation", () => {
  assert.deepEqual(retryIds(results), ["2"]);
  assert.deepEqual(continuationIds(results), ["6"]);
  assert.deepEqual(unknownIds(results), ["4"]);
  assert.deepEqual(alreadySentIds(results), ["5"]);
});

test("follow-ups: a refused address (not retryable) is never offered for retry", () => {
  assert.ok(!retryIds(results).includes("3"));
});

test("follow-ups: a retry sent as source INVOICES is mapped back to the original row id and replaces only that row", () => {
  const orderRows = [row("o1", "SENT", { invoiceId: "i1" }), row("o2", "FAILED", { invoiceId: "i2", retryable: true })];
  assert.deepEqual(invoiceIdsOf(orderRows, ["o2"]), ["i2"]);
  const answer = [row("i2", "SENT", { invoiceId: "i2", orderNumber: "BK-o2" })];
  const back = remapIds(answer, new Map(orderRows.map((r) => [r.invoiceId, r.id])));
  assert.equal(back[0].id, "o2");
  const merged = mergeResults(orderRows, back);
  assert.deepEqual(merged.map((r) => r.outcome), ["SENT", "SENT"]);
  assert.deepEqual(merged.map((r) => r.id), ["o1", "o2"], "order and count unchanged");
});

test("follow-ups: merging never adds or drops a row", () => {
  const merged = mergeResults(results, [row("2", "SENT"), row("ghost", "SENT")]);
  assert.equal(merged.length, results.length);
  assert.equal(merged.find((r) => r.id === "2").outcome, "SENT");
  assert.ok(!merged.some((r) => r.id === "ghost"));
});

test("summary: counts come from the rows themselves", () => {
  assert.deepEqual(summarise(results), { requested: 8, sent: 1, alreadySent: 1, failed: 2, unknown: 1, inProgress: 1, skipped: 1, notAttempted: 1 });
});

// ------------------------------------------------------------------------------------------------ honest wording
test("wording: 'sent' is only what the server reported sent; failures and unconfirmed deliveries are said out loud", () => {
  assert.equal(sendHeadline(summarise(results)), "1 sent, 1 already sent, 2 failed, 1 not confirmed by the mail server, 1 in progress, 1 skipped, 1 not attempted yet");
  assert.equal(sendHeadline(summarise([])), "Nothing was sent");
  assert.equal(OUTCOME_LABEL.UNKNOWN, "Not confirmed");
  assert.equal(sendHeadline(summarise([row("1", "FAILED", { retryable: true })])), "1 failed");
});

test("wording: the alert is green only when nothing went wrong; red when nothing at all was delivered", () => {
  assert.equal(sendAlertType(summarise([row("1", "SENT"), row("2", "SENT")])), "success");
  assert.equal(sendAlertType(summarise([row("1", "ALREADY_SENT")])), "success");
  assert.equal(sendAlertType(summarise([row("1", "SENT"), row("2", "FAILED")])), "warning");
  assert.equal(sendAlertType(summarise([row("1", "SENT"), row("2", "NOT_ATTEMPTED")])), "warning");
  assert.equal(sendAlertType(summarise([row("1", "FAILED"), row("2", "FAILED")])), "error");
  assert.equal(sendAlertType(summarise([row("1", "UNKNOWN")])), "error");
  assert.equal(sendAlertType(summarise([row("1", "SKIPPED")])), "warning");
});

test("wording: the dry-run headline names what will be generated, skipped and what failed before", () => {
  assert.equal(
    checkHeadline({ sendable: 7, requested: 10, willIssue: 2, alreadySent: 1, failedBefore: 1, unknownBefore: 0 }, "order"),
    "7 of 10 orders can be emailed · 2 invoices will be generated first · 1 already sent · 1 failed earlier",
  );
  assert.equal(checkHeadline({ sendable: 1, requested: 1, willIssue: 0, alreadySent: 0, failedBefore: 0, unknownBefore: 0 }, "invoice"), "1 of 1 invoice can be emailed");
});

test("wording: every problem code the server can return has a readable label", () => {
  for (const c of ["NO_EMAIL", "INVALID_EMAIL", "ORDER_DELETED", "ORDER_OFFLOADED", "NOT_INVOICEABLE", "NO_PERMISSION_TO_ISSUE", "ISSUE_FAILED", "NOT_FAILED", "RENDER_FAILED", "TIME_BUDGET", "UNKNOWN_OUTCOME", "REJECTED"]) {
    assert.ok(problemLabel(c) && problemLabel(c) !== c, c);
  }
  assert.equal(problemLabel("SOME_NEW_CODE"), "Some new code");
});

// ------------------------------------------------------------------------------------------------ server errors
test("errors: not configured / unreachable are separate, clear states (nothing was sent)", () => {
  const nc = parseSendError(409, { message: { statusCode: 409, code: "DELIVERY_NOT_CONFIGURED", message: "Email delivery is not configured on the server, so nothing was sent.", problems: ["SMTP_HOST is not set"] } });
  assert.equal(nc.kind, "NOT_CONFIGURED");
  assert.deepEqual(nc.problems, ["SMTP_HOST is not set"]);
  assert.match(nc.message, /nothing was sent/);
  assert.equal(parseSendError(503, { message: { code: "DELIVERY_UNAVAILABLE", message: "The email server could not be reached" } }).kind, "UNAVAILABLE");
});

test("errors: changed count, double click, busy server, forbidden, nothing matched", () => {
  const sc = parseSendError(409, { code: "SELECTION_CHANGED", message: "changed", expected: 5, actual: 7 });
  assert.deepEqual([sc.kind, sc.expected, sc.actual], ["SELECTION_CHANGED", 5, 7]);
  assert.equal(parseSendError(409, { code: "EXPORT_IN_PROGRESS", message: "running" }).kind, "IN_PROGRESS");
  assert.equal(parseSendError(429, {}).kind, "BUSY");
  assert.equal(parseSendError(403, { message: "PERMISSION_DENIED: missing [invoices.send]" }).kind, "FORBIDDEN");
  assert.equal(parseSendError(400, { code: "NO_MATCH", message: "No records match these filters." }).kind, "NOTHING");
  assert.equal(parseSendError(500, undefined).kind, "OTHER");
});

// ------------------------------------------------------------------------------------------------ reports
test("reports: CSV cells are escaped and a formula in a customer-controlled value is neutralised", () => {
  assert.equal(csvCell('a,"b"'), '"a,""b"""');
  assert.equal(csvCell("=1+1"), "'=1+1");
  assert.equal(csvCell("-5"), "'-5");
  assert.equal(csvCell(null), "");
});

test("reports: the send report has a line per record (skipped ones too) with result, code, reason and the masked address", () => {
  const csv = sendResultsCsv(results);
  const lines = csv.trim().split("\r\n");
  assert.equal(lines.length, results.length + 1);
  assert.match(lines[0], /^Reference,Order number,Invoice number,Result,Code,Reason,Recipient \(masked\)/);
  assert.ok(lines.some((l) => l.includes("Skipped") && l.includes("NO_EMAIL")));
  assert.ok(lines.every((l, i) => i === 0 || l.includes("a***@x.com")));
});

test("reports: the generate and export-problem reports list every order / record with its reason", () => {
  const g = generateResultsCsv([{ orderId: "1", orderNumber: "BK-1", outcome: "CREATED", invoiceNumber: "INV-1" }, { orderId: "2", orderNumber: "BK-2", outcome: "SKIPPED", reason: "Order is deleted" }]).trim().split("\r\n");
  assert.equal(g.length, 3);
  assert.match(g[2], /SKIPPED,Order is deleted/);
  const e = exportProblemsCsv([{ id: "x", orderNumber: "BK-9", invoiceNumber: null, code: "ORDER_DELETED", reason: "The order is deleted; restore it first" }]).trim().split("\r\n");
  assert.equal(e.length, 2);
  assert.match(e[1], /BK-9,,ORDER_DELETED/);
  assert.match(reportFileName("send", new Date("2026-11-28T10:15:00Z")), /^invoice-send-report-202611281015\.csv$/);
});

// ------------------------------------------------------------------------------------------------ wiring
// Source is compared in a layout-independent form (Prettier line breaks / trailing commas must not decide a test); comments are removed.
const src = (p) => norm(stripComments(read(p)));
const modal = src("src/components/admin/invoice-send/InvoiceSendModal.tsx");
const invoicePage = src("src/app/admin/sales/_components/InvoiceComp/index.tsx");
const ordersPage = src("src/app/admin/sales/_components/OrderComp/index.tsx");
const service = read("src/services/invoiceSendService.ts");
const endpoints = read("src/lib/endpoints.ts");

test("wiring: both pages open the ONE send dialog, each with its own source", () => {
  assert.match(invoicePage, /<InvoiceSendModal[\s\S]*?source="INVOICES"/);
  assert.match(ordersPage, /<InvoiceSendModal[\s\S]*?source="ORDERS"/);
  assert.match(invoicePage, /canSendInvoices\("INVOICES", hasPermission\)/);
  assert.match(ordersPage, /canSendInvoices\("ORDERS", hasPermission\)/);
});

test("wiring: All Orders offers selected orders AND all orders matching the filters (within the cap)", () => {
  assert.match(ordersPage, /setInvoiceSend\(\{ ids: selectedIds, allMatching: false, filterKey: null \}\)/);
  assert.match(ordersPage, /setInvoiceSend\(\{ ids: \[\], allMatching: true, filterKey: null \}\)/);
  assert.match(ordersPage, /matchingTotal > EXPORT_MAX_INVOICES/);
});

test("wiring: send buttons are hidden without the permission, and a send-only user can still select rows", () => {
  assert.match(invoicePage, /\{canSend && \(\s*<Button icon=\{<MailOutlined \/>\}/);
  assert.match(invoicePage, /const selectable = formats\.length > 0 \|\| canSend/);
  assert.match(ordersPage, /canSendInv && chosen\.some\(\(r\) => !r\.deletedAt\)/);
  assert.match(ordersPage, /const canSelect = [^;]*canSendInv/);
});

test("wiring: Invoice Management shows each invoice's newest delivery (status + masked address) next to the invoice", () => {
  assert.match(invoicePage, /useInvoiceDeliveries\(rows\.map\(\(r\) => r\.id\), canView\)/);
  assert.match(invoicePage, /<DeliveryTag badge=\{deliveries\[r\.id\]\} \/>/);
  assert.match(invoicePage, /Emailed/);
});

test("wiring: the dialog uses the server's dry run, a fresh requestId per click, and never marks anything sent by itself", () => {
  assert.match(modal, /invoiceSendService\.check\(/);
  assert.match(modal, /requestId: newRequestId\(\)/);
  assert.match(modal, /disabled=\{!canRun\}/);
  assert.match(modal, /const canRun = phase === "ready" && !!check && check\.sendable > 0 && configured && !check\.selectionChanged/);
  assert.match(modal, /Email delivery is not configured on the server, so nothing can be sent\./);
  assert.ok(!/notify\.success/.test(modal), "no success toast: the result table is the only statement of what happened");
});

test("wiring: retry / continue / confirm / send-again are separate, explicit buttons with their own server flags", () => {
  assert.match(modal, /intent: "RETRY"\s*\}\)/);
  assert.match(modal, /intent: "RETRY", confirmUnknown: true/);
  assert.match(modal, /resend: true/);
  assert.match(modal, /Continue \(\{notReached\.length\} left\)/);
  assert.match(modal, /Retry \{failed\.length\} failed/);
  assert.match(modal, /Download report \(CSV\)/);
  assert.match(modal, /batchId: batchId\.current/);
});

test("wiring: the service hits the invoice-send endpoints only and sends the bearer header (no token in a URL)", () => {
  for (const k of ["check", "send", "deliveries", "batchReport"]) assert.match(service, new RegExp(`endpoints\\.invoiceSend\\.${k}`));
  assert.match(endpoints, /invoiceSend: \{[\s\S]*?"\/v1\/invoice-send\/send"/);
  assert.match(endpoints, /"\/v1\/invoice-send\/check"/);
  assert.ok(!/token/i.test(service));
});

test("wiring: result reports are downloadable from the generate and export dialogs too", () => {
  assert.match(read("src/app/admin/sales/_components/InvoiceComp/GenerateInvoicesModal.tsx"), /generateResultsCsv\(result\.results\)/);
  assert.match(read("src/components/admin/invoice-export/InvoiceExportModal.tsx"), /exportProblemsCsv\(problems\)/);
});
