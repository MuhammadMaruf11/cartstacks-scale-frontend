// Run with: node --test tests/p08b/historical-import-ui.test.mjs
// PHASE 08B - Historical Order Import admin interface: pure helper tests plus source-level wiring checks (the React screens need the
// full Next / antd toolchain to render, which these tests deliberately do not).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  checkHistoricalFile, buildHistoricalOptions, emptyOptionsForm, validateOptionsForm, parseProductMapText, productMapToText, histActions, histProgress,
  histPending, shouldContinueRun, HIST_MAX_RUN_CALLS, formatBytes, totalWarnings, warningSummary, sampleToNdjson, rowMatchesFilter, formatMoney,
} from "../../src/lib/historicalOrderImport.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const batch = (o = {}) => ({ id: "b1", source: "legacy-x", adapter: "historical-legacy-v1", fileName: "f.json", fileSize: 1, status: "PREVIEWED", totalRows: 10, validRows: 8, invalidRows: 1, duplicateRows: 1, importedRows: 0, failedRows: 0, createdAt: "2026-01-01", ...o });

test("file check: only json / ndjson / jsonl, non-empty, within the server limit", () => {
  assert.equal(checkHistoricalFile({ name: "a.json", size: 10 }), null);
  assert.equal(checkHistoricalFile({ name: "A.NDJSON", size: 10 }), null);
  assert.equal(checkHistoricalFile({ name: "a.jsonl", size: 10 }), null);
  assert.match(checkHistoricalFile({ name: "a.csv", size: 10 }), /\.json, \.ndjson or \.jsonl/);
  assert.match(checkHistoricalFile({ name: "a.json", size: 0 }), /empty/);
  assert.match(checkHistoricalFile({ name: "a.json", size: 5 * 1024 * 1024 }, 1024 * 1024), /5\.0 MB.*1\.0 MB/);
  assert.match(checkHistoricalFile({ name: "a.json", size: 11 * 1024 * 1024 }), /limit/);
  assert.equal(formatBytes(1536), "1.5 KB");
});

test("options: source key / prefix / offset are validated like the server does", () => {
  const f = { ...emptyOptionsForm(), sourceKey: "oldshop" };
  assert.deepEqual(validateOptionsForm(f), []);
  assert.equal(validateOptionsForm({ ...f, sourceKey: "" }).length, 1);
  assert.equal(validateOptionsForm({ ...f, sourceKey: "Old Shop" }).length, 1);
  assert.equal(validateOptionsForm({ ...f, sourceKey: "ab" }).length, 1);
  assert.equal(validateOptionsForm({ ...f, orderNumberPrefix: "TOO-LONG-PREFIX" }).length, 1);
  assert.equal(validateOptionsForm({ ...f, utcOffset: "+6" }).length, 1);
  assert.equal(validateOptionsForm({ ...f, utcOffset: "+15:00" }).length, 1);
  assert.deepEqual(validateOptionsForm({ ...f, utcOffset: "-05:30" }), []);
});

test("payment ledger: OFF by default, and only an explicit true is ever sent", () => {
  assert.equal(emptyOptionsForm().recordPayments, false);
  const base = { ...emptyOptionsForm(), sourceKey: "oldshop" };
  assert.equal(buildHistoricalOptions(base).recordPayments, false);
  assert.equal(buildHistoricalOptions({ ...base, recordPayments: true }).recordPayments, true);
  for (const weird of ["true", 1, "yes", undefined, null]) assert.equal(buildHistoricalOptions({ ...base, recordPayments: weird }).recordPayments, false, `${weird} must not enable ledger records`);
});

test("options payload: normalised, and only differences from the server defaults are sent", () => {
  const defaults = { statusMap: { complete: "COMPLETED", pending: "PENDING" }, paymentStatusMap: { paid: "PAID" } };
  const o = buildHistoricalOptions({
    ...emptyOptionsForm(), sourceKey: " OldShop ", orderNumberPrefix: "old", sourceLabel: "  ", utcOffset: "+06:00",
    statusMap: { complete: "COMPLETED", "shipped out": "SHIPPED", "": "PENDING" }, paymentStatusMap: { paid: "PAID", cod: "UNPAID" },
    fields: { orders: { createdAt: " ordered_on ", number: "" }, items: {} }, productMap: { OLD: "NEW", "": "x", A: "" },
  }, defaults);
  assert.equal(o.sourceKey, "oldshop");
  assert.equal(o.orderNumberPrefix, "OLD");
  assert.equal("sourceLabel" in o, false);
  assert.deepEqual(o.statusMap, { "shipped out": "SHIPPED" });
  assert.deepEqual(o.paymentStatusMap, { cod: "UNPAID" });
  assert.deepEqual(o.fields, { orders: { createdAt: "ordered_on" } });
  assert.deepEqual(o.productMap, { OLD: "NEW" });
  const bare = buildHistoricalOptions({ ...emptyOptionsForm(), sourceKey: "oldshop" });
  for (const k of ["statusMap", "paymentStatusMap", "fields", "productMap"]) assert.equal(k in bare, false);
});

test("product map text round-trips and reports unreadable lines", () => {
  const { map, bad } = parseProductMapText("OLD-1=NEW-1\n\n1234 , CAP-01\nbroken\n=x");
  assert.deepEqual(map, { "OLD-1": "NEW-1", "1234": "CAP-01" });
  assert.deepEqual(bad, [4, 5]);
  assert.equal(productMapToText({ a: "b", c: "d" }), "a=b\nc=d");
});

test("batch actions follow the server states", () => {
  assert.deepEqual(histActions(batch()), { canConfirm: true, canContinue: false, canRetry: false, canDiscard: true, isFinished: false });
  assert.equal(histActions(batch({ validRows: 0 })).canConfirm, false, "nothing ready -> cannot confirm");
  const proc = histActions(batch({ status: "PROCESSING", validRows: 3, importedRows: 5 }));
  assert.equal(proc.canContinue, true); assert.equal(proc.canDiscard, false); assert.equal(proc.canConfirm, false);
  const done = histActions(batch({ status: "COMPLETED", validRows: 0, importedRows: 8 }));
  assert.deepEqual(done, { canConfirm: false, canContinue: false, canRetry: false, canDiscard: false, isFinished: true });
  const err = histActions(batch({ status: "COMPLETED_WITH_ERRORS", validRows: 0, importedRows: 6, failedRows: 2 }));
  assert.equal(err.canRetry, true); assert.equal(err.isFinished, true); assert.equal(err.canDiscard, false);
  assert.equal(histActions(batch({ status: "CANCELLED" })).canConfirm, false);
  assert.equal(histActions(batch({ status: "CANCELLED" })).canRetry, false);
});

test("progress is settled / (settled + waiting); a preview shows none", () => {
  assert.equal(histProgress(batch()), 0);
  assert.equal(histProgress(batch({ status: "PROCESSING", validRows: 6, importedRows: 3, failedRows: 1 })), 40);
  assert.equal(histProgress(batch({ status: "COMPLETED", validRows: 0, importedRows: 5 })), 100);
  assert.equal(histProgress(batch({ status: "PROCESSING", validRows: 0, importedRows: 0, failedRows: 0 })), 0);
  assert.equal(histPending(batch({ validRows: -3 })), 0);
});

test("run loop: continues only while the server reports more AND made progress; capped; stoppable", () => {
  assert.equal(shouldContinueRun({ hasMore: true, processedThisCall: 200 }, 1), true);
  assert.equal(shouldContinueRun({ hasMore: false, processedThisCall: 200 }, 1), false);
  assert.equal(shouldContinueRun({ hasMore: true, processedThisCall: 0 }, 1), false, "no progress -> stop instead of looping");
  assert.equal(shouldContinueRun({ hasMore: true, processedThisCall: 5 }, HIST_MAX_RUN_CALLS), false, "safety cap");
  assert.equal(shouldContinueRun({ hasMore: true, processedThisCall: 5 }, 3, true), false, "user pressed stop");
  assert.ok(HIST_MAX_RUN_CALLS * 200 >= 50000, "cap covers the backend's hard order ceiling");
});

test("warnings and filters", () => {
  const c = { A: 2, B: 5 };
  assert.equal(totalWarnings(c), 7); assert.equal(totalWarnings(undefined), 0);
  assert.deepEqual(warningSummary(c).map((w) => w.code), ["B", "A"]);
  assert.equal(rowMatchesFilter({ status: "FAILED" }, "ALL"), true);
  assert.equal(rowMatchesFilter({ status: "FAILED" }, "VALID"), false);
  assert.equal(formatMoney(null), "-"); assert.equal(formatMoney(1234.5), (1234.5).toLocaleString(undefined, { maximumFractionDigits: 2 }));
});

test("sample as NDJSON: one order per line with its own items / payments / customer", () => {
  const nd = sampleToNdjson({
    orders: [{ order_id: 1, customer_id: 7 }, { order_id: 2, customer_id: 9 }], orderItems: [{ order_id: 1, sku: "A" }, { order_id: 1, sku: "B" }, { order_id: 2, sku: "C" }],
    payments: [{ order_id: 1, amount: 5 }], customers: [{ id: 7, name: "X" }],
  });
  const lines = nd.trim().split("\n").map((l) => JSON.parse(l));
  assert.equal(lines.length, 2);
  assert.equal(lines[0].items.length, 2); assert.equal(lines[1].items.length, 1);
  assert.equal(lines[0].payments.length, 1); assert.equal(lines[1].payments.length, 0);
  assert.equal(lines[0].customer.name, "X"); assert.equal("customer" in lines[1], false);
});

// ------------------------------------------------------------------------------------------------ wiring
test("wiring: endpoints match the 08A controller and every call uses the existing authenticated client", () => {
  const ep = read("src/lib/endpoints.ts");
  for (const r of ["defaults", "sample", "preview", "list", "detail", "rows", "confirm", "retry", "discard"]) assert.match(ep, new RegExp(`historicalImports: \\{[\\s\\S]*${r}:`));
  assert.match(ep, /\/v1\/orders\/historical-imports/);
  const svc = strip(read("src/services/historicalOrderImportService.ts"));
  assert.match(svc, /import \{ clientApi \} from "@\/lib\/axios"/);
  assert.equal(/fetch\(|XMLHttpRequest|axios\.create/.test(svc), false, "no side channel around the shared client");
});

test("wiring: the page is permission-gated by orders.import, in the sidebar with the same permission, and never calls the old / other import APIs", () => {
  const page = strip(read("src/app/admin/sales/orders/historical-import/page.tsx"));
  assert.match(page, /hasPermission\("orders\.import"\)/);
  assert.match(page, /permLoading/);
  const side = read("src/app/admin/_components/constant/adminSidebarData.tsx");
  assert.match(side, /name: "Historical Order Import",\s*path: "\/admin\/sales\/orders\/historical-import",\s*permission: "orders\.import"/);
  for (const f of ["src/app/admin/sales/orders/historical-import/page.tsx", "src/app/admin/sales/orders/historical-import/_components/BatchView.tsx", "src/hooks/useHistoricalOrderImport.ts", "src/services/historicalOrderImportService.ts"]) {
    const s = strip(read(f));
    assert.equal(/orders\.imports\b|bulkCsv|orderBulkCsvService|ordersService/.test(s), false, `${f} must not touch third-party / bulk CSV APIs`);
    assert.equal(/endpoints\.(payments|inventory|stock|notifications|couriers?|email)/i.test(s), false, `${f} must not call stock / payment / e-mail / courier endpoints`);
  }
});

test("wiring: payment ledger is a deliberate opt-in and the confirmation step needs an explicit acknowledgement", () => {
  const opts = strip(read("src/app/admin/sales/orders/historical-import/_components/OptionsForm.tsx"));
  assert.match(opts, /checked=\{value\.recordPayments\}/);
  const bv = strip(read("src/app/admin/sales/orders/historical-import/_components/BatchView.tsx"));
  assert.match(bv, /disabled: !understood/);
  assert.match(bv, /WILL be created/);
  assert.match(bv, /No payment ledger records will be created/);
  assert.match(bv, /maskClosable=\{false\}/);
  // the only way to start an import is through the modal (or Continue / Retry on an already confirmed batch)
  assert.equal((bv.match(/execute\("confirm"\)/g) ?? []).length, 2, "modal OK + Continue");
});

test("wiring: no double submission, cancellable preview, retry / discard only where the batch state allows", () => {
  const page = strip(read("src/app/admin/sales/orders/historical-import/page.tsx"));
  assert.match(page, /if \(previewM\.isPending\) return/);
  assert.match(page, /disabled=\{!ready \|\| busy\}/);
  assert.match(page, /previewM\.cancel\(\)/);
  const hook = strip(read("src/hooks/useHistoricalOrderImport.ts"));
  assert.match(hook, /ALREADY_RUNNING/);
  assert.match(hook, /AbortController/);
  assert.match(hook, /shouldContinueRun/);
  const bv = strip(read("src/app/admin/sales/orders/historical-import/_components/BatchView.tsx"));
  assert.match(bv, /canRetryAll &&/); assert.match(bv, /canDiscard &&/); assert.match(bv, /actions\.canContinue &&/); // 08C: retry / discard come from the server\'s recovery flags (falling back to the 08B rules)
  assert.match(bv, /beforeunload/);
});

test("privacy: the screens never render customer names, phones, e-mails or addresses", () => {
  const all = ["page.tsx", "_components/BatchView.tsx", "_components/GuidePanel.tsx", "_components/OptionsForm.tsx"].map((f) => strip(read(`src/app/admin/sales/orders/historical-import/${f}`))).join("\n");
  assert.equal(/customerName|customerPhone|customerEmail|shippingAddress|\.phone|\.email\b/.test(all), false);
  assert.match(all, /not shown here/);
});

test("the Bulk CSV, third-party import and order creation screens are untouched by this phase", () => {
  const bulk = read("src/app/admin/sales/orders/bulk-csv/page.tsx");
  assert.equal(/historical/i.test(bulk), false);
  assert.equal(/historical/i.test(read("src/services/ordersService.ts")), false);
  assert.equal(/historical/i.test(read("src/app/admin/sales/orders/create/page.tsx")), false);
});
