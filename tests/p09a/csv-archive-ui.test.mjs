// Run with: node --test tests/p09a/csv-archive-ui.test.mjs
// PHASE 09A - order CSV archive screen: pure helpers (validation, selection, confirmation text) plus source-level wiring checks.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  MAX_SELECTED_ORDERS, buildSelection, describeSelection, emptyArchiveForm, formatBytes, isRealDay, isValidArchiveCode, previewConfirmable, selectionLabel, validateArchiveForm,
} from "../../src/lib/csvArchive.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const form = (o = {}) => ({ ...emptyArchiveForm(), ...o });

test("date range: needs at least one real date, and start must not be after end", () => {
  assert.deepEqual(validateArchiveForm(form()), ["Choose a start date, an end date, or both."]);
  assert.deepEqual(validateArchiveForm(form({ createdFrom: "2026-01-01" })), []);
  assert.deepEqual(validateArchiveForm(form({ createdTo: "2026-01-31" })), []);
  assert.match(validateArchiveForm(form({ createdFrom: "2026-02-30" }))[0], /start date is not a valid/);
  assert.match(validateArchiveForm(form({ createdTo: "31/01/2026" }))[0], /end date is not a valid/);
  assert.deepEqual(validateArchiveForm(form({ createdFrom: "2026-03-01", createdTo: "2026-02-01" })), ["The start date is after the end date."]);
  assert.equal(isRealDay("2024-02-29"), true);
  assert.equal(isRealDay("2025-02-29"), false);
});

test("selected orders: at least one and at most the cap; duplicates are not sent twice", () => {
  assert.deepEqual(validateArchiveForm(form({ mode: "SELECTED" })), ["Select at least one order."]);
  assert.deepEqual(validateArchiveForm(form({ mode: "SELECTED", selectedIds: ["a"] })), []);
  const many = Array.from({ length: MAX_SELECTED_ORDERS + 1 }, (_, i) => `id${i}`);
  assert.match(validateArchiveForm(form({ mode: "SELECTED", selectedIds: many }))[0], /at most 1000/);
  assert.deepEqual(buildSelection(form({ mode: "SELECTED", selectedIds: ["a", "b", "a"], createdFrom: "2026-01-01", status: "COMPLETED" })), { mode: "SELECTED", orderIds: ["a", "b"] });
});

test("the selection sent to the server contains only the fields of the chosen mode", () => {
  assert.deepEqual(buildSelection(form({ createdFrom: "2026-01-01", createdTo: "2026-01-31", status: "COMPLETED", selectedIds: ["x"] })), { mode: "FILTER", createdFrom: "2026-01-01", createdTo: "2026-01-31", status: "COMPLETED" });
  assert.deepEqual(buildSelection(form({ createdFrom: "2026-01-01" })), { mode: "FILTER", createdFrom: "2026-01-01" });
});

test("confirmation text states exactly what will be archived", () => {
  assert.deepEqual(describeSelection({ mode: "FILTER", createdFrom: "2026-01-01", createdTo: "2026-01-31" }), ["Orders created from 2026-01-01 to 2026-01-31 (UTC days, both included)", "Any status"]);
  assert.deepEqual(describeSelection({ mode: "FILTER", createdFrom: "2026-01-01", status: "CANCELLED" }), ["Orders created on or after 2026-01-01 (UTC)", "Status: CANCELLED"]);
  assert.deepEqual(describeSelection({ mode: "FILTER", createdTo: "2026-01-31" }), ["Orders created on or before 2026-01-31 (UTC)", "Any status"]);
  assert.deepEqual(describeSelection({ mode: "SELECTED", orderIds: ["a", "b"] }), ["2 selected order(s)"]);
  assert.equal(selectionLabel({ mode: "SELECTED", selectedOrders: 3 }), "3 selected order(s)");
  assert.equal(selectionLabel({ mode: "FILTER", createdFrom: "2026-01-01", createdTo: "2026-01-31", status: "COMPLETED" }), "2026-01-01 → 2026-01-31 · COMPLETED");
  assert.equal(selectionLabel(null), "-");
});

test("generate is possible only for a preview the server allows and that has orders", () => {
  const ok = { selection: { mode: "FILTER" }, orders: 5, expectedRecords: {}, excluded: { offloaded: 0, softDeleted: 0 }, exclusions: [], blockers: [], canCreate: true };
  assert.equal(previewConfirmable(ok), true);
  assert.equal(previewConfirmable({ ...ok, canCreate: false }), false);
  assert.equal(previewConfirmable({ ...ok, blockers: [{ code: "X", message: "m" }] }), false);
  assert.equal(previewConfirmable({ ...ok, orders: 0 }), false);
  assert.equal(previewConfirmable(null), false);
});

test("download codes are validated before any request; sizes are readable", () => {
  assert.equal(isValidArchiveCode("CSVA-20261204-ABCDEF"), true);
  for (const bad of ["../x", "CSVA-20261204-abcdef", "", "CSVA-20261204-ABCDEF/../x", "x"]) assert.equal(isValidArchiveCode(bad), false);
  assert.equal(formatBytes(512), "512 B"); assert.equal(formatBytes(1536), "1.5 KB"); assert.equal(formatBytes(5 * 1024 * 1024), "5.0 MB"); assert.equal(formatBytes(null), "-");
});

test("wiring: endpoints, service and hooks use the authenticated client and the 09A routes only", () => {
  const ep = read("src/lib/endpoints.ts");
  for (const r of ["/v1/csv-archive/overview", "/v1/csv-archive/orders", "/v1/csv-archive/preview", "/v1/csv-archive/archives"]) assert.ok(ep.includes(r), r);
  assert.match(ep, /download: \(code: string\) => `\/v1\/csv-archive\/archives\/\$\{encodeURIComponent\(code\)\}\/download`/);
  const svc = strip(read("src/services/csvArchiveService.ts"));
  assert.match(svc, /confirm: true, expectedOrders/);
  assert.match(svc, /responseType: "blob"/);
  assert.equal(/fetch\(|XMLHttpRequest|axios\.create|\.delete\(|\.put\(|\.patch\(/.test(svc), false, "the client never deletes or edits anything");
  assert.equal(/orders\.import|historical|offloading|bulkCsv/i.test(svc), false, "no other import/offload API is called");
  assert.match(strip(read("src/hooks/useCsvArchive.ts")), /api\.create\(v\.selection, v\.expectedOrders\)/);
});

test("wiring: the screen is permission gated, confirms before generating, blocks double submission and offers download per archive", () => {
  const c = strip(read("src/app/admin/sales/_components/CsvArchive/CsvArchiveComp.tsx"));
  assert.match(c, /hasPermission\("orders\.csv_archive"\)/);
  assert.match(c, /if \(!can\) return/);
  assert.match(c, /Create this CSV archive\?/);
  assert.match(c, /okButtonProps=\{\{ disabled: !previewConfirmable\(preview\) \|\| !understood, loading: createM\.isPending \}\}/);
  assert.match(c, /if \(!preview \|\| !previewConfirmable\(preview\) \|\| createM\.isPending\) return/);
  assert.match(c, /if \(previewM\.isPending \|\| createM\.isPending\) return/);
  assert.match(c, /beforeunload/);
  assert.match(c, /isValidArchiveCode\(code\)/);
  assert.match(c, /Not verified/);
  assert.match(c, /Export only/);
  // every hook is called before the early returns (rules of hooks)
  assert.ok(c.indexOf("useEffect(") < c.indexOf("if (permLoading) return"));
  assert.equal(/customerName|customerPhone|customerEmail/.test(c), false, "the picker shows no customer data");
});

test("wiring: sidebar entry and page exist behind orders.csv_archive; Bulk CSV and Offloading screens are untouched", () => {
  const side = read("src/app/admin/_components/constant/adminSidebarData.tsx");
  assert.match(side, /name: "Order CSV Archive",\s*path: "\/admin\/sales\/orders\/csv-archive",\s*permission: "orders\.csv_archive"/);
  assert.match(read("src/app/admin/sales/orders/csv-archive/page.tsx"), /CsvArchiveComp/);
  assert.equal(/csv-archive|CsvArchive/i.test(read("src/app/admin/sales/orders/offloading/page.tsx")), false);
  assert.equal(/csv-archive|CsvArchive/i.test(read("src/app/admin/sales/orders/bulk-csv/page.tsx")), false);
});
