// Phase 12B frontend tests. Run: node --test tests/p12b/*.test.mjs   (Node 22+, strips types natively)
// These are plain node:test checks of the pure helpers and of the component/service SOURCE (no browser, no React render).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  deriveSubscriberCsvAccess, buildExportRequest, describeExport, hasActiveFilters, filterRows, previewTiles, resultTiles, resultHeadline,
  canConfirm, canRetry, hasProblemRows, rowStatusText, readBlobError, rowIdentifier, CONSENT_WARNING_TITLE, CONSENT_WARNING_POINTS,
} from "../../src/lib/subscriberCsv.ts";
import { quickImportConsentPayload, importConsentError } from "../../src/lib/newsletterConsent.ts";

const read = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");
const has = (...keys) => (k) => keys.includes(k);
const ND = "app/admin/settings/(page-settings)/newsletter/_components";

const row = (o = {}) => ({ line: 2, email: "a@b.co", action: "CREATE", status: "VALID", errors: [], warnings: [], changes: [], safetySkipped: false, outcome: null, failure: null, ...o });
const prev = (o = {}) => ({ totalRows: 5, validRows: 3, invalidRows: 1, duplicateRows: 1, newSubscribers: 2, toUpdate: 1, unchanged: 0, invalidEmails: 1, invalidStatusValues: 0, consentWarnings: 1, skippedForSafety: 1, willBeOptedIn: 0, ...o });
const res = (o = {}) => ({ totalRows: 5, created: 2, updated: 1, unchanged: 0, failed: 0, invalid: 0, duplicates: 0, skippedForSafety: 0, optedIn: 0, ...o });

test("RBAC (UI): import and export each need their own key AND newsletter.manage_contacts", () => {
  assert.deepEqual(deriveSubscriberCsvAccess(has("newsletter.import_contacts", "newsletter.manage_contacts")), { canImport: true, canExport: false, canSeeGuide: true });
  assert.equal(deriveSubscriberCsvAccess(has("newsletter.import_contacts")).canImport, false);
  assert.equal(deriveSubscriberCsvAccess(has("newsletter.export_contacts")).canExport, false);
  assert.equal(deriveSubscriberCsvAccess(has("newsletter.export_contacts", "newsletter.manage_contacts")).canExport, true);
  assert.equal(deriveSubscriberCsvAccess(has("newsletter.manage_contacts", "newsletter.manage_consent")).canImport, false);
  assert.equal(deriveSubscriberCsvAccess(has("newsletter.view")).canSeeGuide, false);
});

test("the access hook and the Contacts page gate the buttons; no permission means no button", () => {
  const hook = read("hooks/useNewsletterAccess.ts");
  assert.match(hook, /canImportContactsCsv: hasPermission\("newsletter.import_contacts"\) && hasPermission\("newsletter.manage_contacts"\)/);
  assert.match(hook, /canExportContactsCsv: hasPermission\("newsletter.export_contacts"\) && hasPermission\("newsletter.manage_contacts"\)/);
  const page = read(`${ND}/NewsletterContacts.tsx`);
  assert.match(page, /access\.canImportContactsCsv &&[^\n]*Import CSV/);
  assert.match(page, /access\.canExportContactsCsv &&[^\n]*Export CSV/);
  assert.match(page, /rowSelection=\{access\.canExportContactsCsv/);
  assert.match(page, /<ImportContactsModal /, "the existing quick import is still there");
  assert.match(page, /Add contact/);
});

test("export request: selected sends de-duplicated ids only; all sends nothing else; filtered sends only set filters", () => {
  assert.deepEqual(buildExportRequest({ scope: "selected", selectedIds: ["a", "b", "a"], filters: { search: "x" } }), { scope: "selected", ids: ["a", "b"] });
  assert.deepEqual(buildExportRequest({ scope: "all", selectedIds: ["a"], filters: { search: "x" } }), { scope: "all" });
  assert.deepEqual(buildExportRequest({ scope: "filtered", selectedIds: [], filters: { search: "ana", consent: "OPTED_IN" }, source: "import", createdFrom: "2026-01-01" }),
    { scope: "filtered", filters: { search: "ana", consent: "OPTED_IN", source: "import", createdFrom: "2026-01-01" } });
  assert.deepEqual(buildExportRequest({ scope: "filtered", selectedIds: [], filters: { status: "FAILED" } }), { scope: "filtered", filters: { status: "FAILED", statusChannel: "EMAIL" } });
  assert.deepEqual(buildExportRequest({ scope: "filtered", selectedIds: [], filters: {} }), { scope: "filtered", filters: {} });
});

test("export wording and filter detection", () => {
  assert.equal(describeExport("selected", { selected: 1 }), "1 selected contact");
  assert.equal(describeExport("filtered", { selected: 0, filteredTotal: 12 }), "12 contacts matching the current search and filters");
  assert.equal(describeExport("all", { selected: 0, total: 3 }), "all 3 contacts");
  assert.equal(describeExport("all", { selected: 0 }), "every contact");
  assert.equal(hasActiveFilters({}), false);
  assert.equal(hasActiveFilters({ consent: "NONE" }), true);
});

test("CONSENT: the import dialog always shows the prominent warning, and it says importing is not consent", () => {
  assert.match(CONSENT_WARNING_TITLE, /does not give marketing consent/);
  assert.ok(CONSENT_WARNING_POINTS.some((p) => /NO marketing consent/.test(p)));
  assert.ok(CONSENT_WARNING_POINTS.some((p) => /never applied/.test(p)));
  assert.ok(CONSENT_WARNING_POINTS.some((p) => /unsubscribed stay unsubscribed/.test(p)));
  assert.ok(CONSENT_WARNING_POINTS.some((p) => /never sends/.test(p)));
  const modal = read(`${ND}/SubscriberCsvImportModal.tsx`);
  assert.match(modal, /<ConsentWarning \/>/);
  assert.match(modal, /type="warning"/);
  assert.ok(modal.indexOf("<ConsentWarning />") < modal.indexOf("Upload.Dragger"), "warning is shown before the upload control");
});

test("the import UI offers every required action", () => {
  const modal = read(`${ND}/SubscriberCsvImportModal.tsx`);
  for (const t of ["Download template", "Download sample", "Field guide", "Download error report", "Upload a corrected file", "Retry failed rows", "Import another file", "Upload.Dragger"]) assert.ok(modal.includes(t), t);
  const svc = read("services/subscriberCsvService.ts");
  for (const m of ["preview", "confirm", "retry", "discard", "exportContacts", "download", "guide"]) assert.match(svc, new RegExp(`${m}:`), m);
  assert.match(svc, /responseType: "blob"/);
  const ep = read("lib/endpoints.ts");
  assert.match(ep, /\/v1\/newsletter\/subscriber-csv\/preview/);
  assert.match(ep, /error-report\.csv/);
});

test("the UI never offers a way to apply consent from the file", () => {
  const files = [`${ND}/SubscriberCsvImportModal.tsx`, `${ND}/SubscriberCsvExportModal.tsx`, "services/subscriberCsvService.ts", "lib/subscriberCsv.ts"].map(read).join("\n");
  assert.doesNotMatch(files, /marketingConsent|consentNote:|reconsent|confirmLegacy|recordConsent/i);
  assert.doesNotMatch(files, /Checkbox/);
});

test("preview tiles cover every required count and flag problems", () => {
  const t = Object.fromEntries(previewTiles(prev()).map((x) => [x.key, x]));
  for (const k of ["total", "valid", "new", "update", "unchanged", "invalid", "dup", "email", "status", "consent", "safety"]) assert.ok(t[k], k);
  assert.equal(t.invalid.tone, "bad"); assert.equal(t.consent.tone, "warn"); assert.equal(t.valid.value, 3);
  assert.equal(Object.fromEntries(previewTiles(prev({ invalidRows: 0 })).map((x) => [x.key, x])).invalid.tone, "neutral");
});

test("final summary never claims full success when anything was not imported", () => {
  assert.equal(resultHeadline("COMPLETED", res()).type, "success");
  assert.match(resultHeadline("COMPLETED", res()).text, /No marketing consent was granted/);
  const w = resultHeadline("COMPLETED_WITH_ERRORS", res({ failed: 1, invalid: 2 }));
  assert.equal(w.type, "warning"); assert.match(w.text, /3 rows were NOT imported/); assert.doesNotMatch(w.text, /success/i);
  assert.equal(resultHeadline("PREVIEWED", res()).type, "info");
  assert.equal(resultTiles(res({ failed: 2 })).find((x) => x.key === "failed").tone, "bad");
});

test("row filters, row labels and button rules", () => {
  const rows = [row(), row({ line: 3, action: "SKIP", status: "INVALID", errors: ["x"] }), row({ line: 4, action: "UPDATE", warnings: ["w"] }), row({ line: 5, action: "SKIP", status: "DUPLICATE", errors: ["d"] }), row({ line: 6, status: "VALID", outcome: "FAILED", failure: "f" })];
  assert.deepEqual(filterRows(rows, "problems").map((r) => r.line), [3, 5, 6]);
  assert.deepEqual(filterRows(rows, "warnings").map((r) => r.line), [4]);
  assert.deepEqual(filterRows(rows, "create").map((r) => r.line), [2, 6]);
  assert.equal(filterRows(rows, "all").length, 5);
  assert.equal(rowStatusText(row({ status: "INVALID", action: "SKIP" })), "Invalid — not imported");
  assert.equal(rowStatusText(row({ outcome: "FAILED" })), "Failed");
  assert.equal(rowStatusText(row({ action: "CREATE" })), "Will be created");
  const b = { id: "1", fileName: "a.csv", fileSize: 1, status: "PREVIEWED", totalRows: 5, warnings: [], createdAt: "", summary: { preview: prev() }, rows };
  assert.equal(canConfirm(b), true);
  assert.equal(canConfirm({ ...b, summary: { preview: prev({ validRows: 0 }) } }), false, "nothing valid → no confirm button");
  assert.equal(canConfirm({ ...b, status: "COMPLETED" }), false, "a finished import cannot be confirmed again");
  assert.equal(canRetry({ ...b, status: "COMPLETED_WITH_ERRORS" }), true);
  assert.equal(canRetry({ ...b, status: "COMPLETED_WITH_ERRORS", rows: [row()] }), false);
  assert.equal(hasProblemRows(b), true);
  assert.equal(hasProblemRows({ ...b, rows: [row()] }), false);
});

test("a failed blob request surfaces the server's own message", async () => {
  const blob = new Blob([JSON.stringify({ message: "This export has 30000 contacts; the limit is 20000." })]);
  assert.match(await readBlobError(blob, "fallback"), /limit is 20000/);
  assert.equal(await readBlobError(new Blob(["not json"]), "fallback"), "fallback");
  assert.equal(await readBlobError(undefined, "fallback"), "fallback");
});

test("the double-submit guard: confirm/export handlers ignore clicks while busy", () => {
  assert.match(read(`${ND}/SubscriberCsvImportModal.tsx`), /if \(busy\) return;/);
  assert.match(read(`${ND}/SubscriberCsvExportModal.tsx`), /if \(busy\) return;/);
});

// ------------------------------------------------------------------------------------------------ audit fix 1: phone-only rows
test("phone-only rows are identified by their phone on screen, counted, and flagged in the preview", () => {
  assert.equal(rowIdentifier({ email: "a@b.co", phone: "0171" }), "a@b.co");
  assert.equal(rowIdentifier({ email: "", phone: "01712345678" }), "01712345678");
  assert.equal(rowIdentifier({ email: "" }), "—");
  const t = Object.fromEntries(previewTiles(prev({ missingIdentifier: 2, phoneOnlyRows: 3 })).map((x) => [x.key, x]));
  assert.equal(t.noid.value, 2); assert.equal(t.noid.tone, "bad"); assert.equal(t.phoneonly.value, 3);
  assert.equal(Object.fromEntries(previewTiles(prev()).map((x) => [x.key, x])).noid.value, 0, "older summaries without the counters still render");
  const modal = read(`${ND}/SubscriberCsvImportModal.tsx`);
  assert.match(modal, /rowIdentifier\(r\)/); assert.match(modal, /phone-only/); assert.match(modal, /email<\/b> or a <b>phone number/);
  assert.match(modal, /v === "either"/);
});

// ------------------------------------------------------------------------------------------------ audit fix 2: Quick Import consent
test("QUICK IMPORT: without newsletter.manage_consent the consent payload is ALWAYS confirmed:false, whatever the state says", () => {
  assert.deepEqual(quickImportConsentPayload(false, true, "Expo sheet 2026-10-02"), { confirmed: false, note: "" });
  assert.deepEqual(quickImportConsentPayload(false, false, "x"), { confirmed: false, note: "" });
  assert.deepEqual(quickImportConsentPayload(true, false, "x"), { confirmed: false, note: "" });
  assert.deepEqual(quickImportConsentPayload(true, true, "  Expo sheet 2026-10-02  "), { confirmed: true, note: "Expo sheet 2026-10-02" });
});

test("QUICK IMPORT: the modal hides the consent box without the permission, keeps it (with note validation) with it, and the page passes the permission", () => {
  const m = read(`${ND}/ImportContactsModal.tsx`);
  assert.match(m, /canManageConsent = false/, "defaults to NO consent ability");
  assert.match(m, /\{canManageConsent && \(\s*<div className="rounded-lg border border-border p-3 space-y-2">\s*<Checkbox/);
  assert.match(m, /Manage consent<\/b> permission/);
  assert.match(m, /quickImportConsentPayload\(canManageConsent, confirmed, note\)/);
  assert.match(m, /importConsentError\(wantsConsent, note\)/, "evidence-note validation is kept");
  assert.doesNotMatch(m, /consent: \{ confirmed, note: note\.trim\(\) \}/, "no raw consent object bypassing the permission");
  assert.match(read(`${ND}/NewsletterContacts.tsx`), /<ImportContactsModal .*canManageConsent=\{access\.canManageConsent\}/);
  assert.match(read("hooks/useNewsletterAccess.ts"), /canManageConsent: hasPermission\("newsletter\.manage_consent"\)/);
});

test("QUICK IMPORT: a consent confirmation still needs a real evidence note (existing validation unchanged)", () => {
  assert.ok(importConsentError(true, ""));
  assert.ok(importConsentError(true, "short"));
  assert.equal(importConsentError(true, "Expo opt-in sheets, 2 Oct 2026"), null);
  assert.equal(importConsentError(false, ""), null);
});
