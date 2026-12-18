// PHASE 06A frontend tests. Run: node --test tests/06a/campaign-export-fe.test.mjs   (Node 22+, types stripped natively)
// [BEHAVIOUR] the pure helpers are executed. [SOURCE-CONTRACT] the table / service / endpoint wiring is read in a
// layout-independent form. There is NO rendered-browser test here: antd / next / react are not installed in this environment.
import test from "node:test";
import assert from "node:assert/strict";
import { norm, stripComments, readSrc } from "../_lib/source.mjs";
import {
  CAMPAIGN_STATUS_OPTIONS, EXPORT_EMPTY_HINT, campaignFilterParams, canExportCampaigns, exportButtonState, exportSuccessMessage,
} from "../../src/app/admin/settings/(page-settings)/campaign/_components/campaignExport.ts";

const DIR = "src/app/admin/settings/(page-settings)/campaign/_components";
const table = norm(stripComments(readSrc(`${DIR}/CampaignTable.tsx`)));
const service = norm(stripComments(readSrc("src/services/campaignService.ts")));
const endpoints = norm(stripComments(readSrc("src/lib/endpoints.ts")));
const hook = norm(stripComments(readSrc("src/hooks/useCampaign.ts")));

// ---------------------------------------------------------------- behaviour
test("[BEHAVIOUR] filter params: blanks are omitted, search is trimmed, status passes through", () => {
  assert.deepEqual(campaignFilterParams({ search: "", status: undefined }), {});
  assert.deepEqual(campaignFilterParams({ search: "   ", status: null }), {});
  assert.deepEqual(campaignFilterParams({ search: "  ঈদ অফার ", status: "Active" }), { search: "ঈদ অফার", status: "Active" });
  assert.deepEqual(campaignFilterParams({ search: "eid" }), { search: "eid" });
});

test("[BEHAVIOUR] status options are exactly the four statuses the backend derives", () => {
  assert.deepEqual(CAMPAIGN_STATUS_OPTIONS.map((o) => o.value), ["Active", "Upcoming", "Expired", "Inactive"]);
});

test("[BEHAVIOUR] permission: shown only with campaigns.view", () => {
  assert.equal(canExportCampaigns((k) => k === "campaigns.view"), true);
  assert.equal(canExportCampaigns(() => false), false);
  assert.equal(canExportCampaigns((k) => k === "campaigns.update"), false);
});

test("[BEHAVIOUR] button state: hidden without permission, disabled while loading / exporting / empty, otherwise enabled", () => {
  const base = { canExport: true, permissionsLoading: false, listLoading: false, rowCount: 5, exporting: false };
  assert.deepEqual(exportButtonState(base), { visible: true, disabled: false, loading: false });
  assert.equal(exportButtonState({ ...base, canExport: false }).visible, false);
  // while permissions load the button is shown disabled rather than flashing in / out
  assert.deepEqual(exportButtonState({ ...base, canExport: false, permissionsLoading: true }), { visible: true, disabled: true, loading: false });
  assert.deepEqual(exportButtonState({ ...base, exporting: true }), { visible: true, disabled: true, loading: true });
  assert.deepEqual(exportButtonState({ ...base, listLoading: true, rowCount: undefined }), { visible: true, disabled: true, loading: false });
  const empty = exportButtonState({ ...base, rowCount: 0 });
  assert.equal(empty.disabled, true);
  assert.equal(empty.hint, EXPORT_EMPTY_HINT);
  // a list that failed to load (rowCount unknown) does not block the export; the server answers it properly
  assert.equal(exportButtonState({ ...base, rowCount: undefined }).disabled, false);
});

test("[BEHAVIOUR] success message is singular / plural", () => {
  assert.equal(exportSuccessMessage(1), "Exported 1 campaign.");
  assert.equal(exportSuccessMessage(12), "Exported 12 campaigns.");
});

// ---------------------------------------------------------------- source contract
test("[SOURCE-CONTRACT] endpoint + service: GET /v1/campaigns/export as a Blob (keeps the UTF-8 BOM), with the list's filters", () => {
  const campaignBlock = endpoints.slice(endpoints.indexOf("campaign: {"), endpoints.indexOf("notifications: {"));
  assert.match(campaignBlock, /export: "\/v1\/campaigns\/export"/);
  assert.match(campaignBlock, /list: "\/v1\/campaigns"/); // existing entries untouched
  assert.match(service, /exportCsv: async \(params\?: \{ search\?: string; status\?: string \}\)/);
  assert.match(service, /clientApi\.get\(endpoints\.campaign\.export, \{ params, responseType: "blob" \}\)/);
  assert.match(service, /content-disposition/);
  assert.match(service, /x-export-rows/);
  // a failed export surfaces the SERVER's message (empty result, bad filter, no permission), parsed out of the blob
  assert.match(service, /throw new Error\(await readBlobError\(/);
  // the list call accepts the same filters
  assert.match(service, /getAll: async \(params\?: \{ page\?: number; limit\?: number; search\?: string; status\?: string \}\)/);
  assert.match(hook, /useCampaigns = \(params\?: \{ page\?: number; limit\?: number; search\?: string; status\?: string \}\)/);
});

test("[SOURCE-CONTRACT] table: ONE filterParams object feeds both the list and the export", () => {
  assert.match(table, /const filterParams = campaignFilterParams\(\{ search, status \}\)/);
  assert.match(table, /useCampaigns\(\{ page: 1, limit: 50, \.\.\.filterParams \}\)/);
  assert.match(table, /campaignService\.exportCsv\(filterParams\)/);
});

test("[SOURCE-CONTRACT] table: a visible 'Export CSV' action, permission-gated, with loading / disabled state and error + success toasts", () => {
  assert.match(table, />\s*Export CSV\s*</);
  assert.match(table, /canExportCampaigns\(hasPermission\)/);
  assert.match(table, /exportState\.visible &&/);
  assert.match(table, /disabled=\{exportState\.disabled\}/);
  assert.match(table, /loading=\{exportState\.loading\}/);
  assert.match(table, /toast\.success\(exportSuccessMessage\(rows\)\)/);
  assert.match(table, /toast\.error\(e instanceof Error && e\.message \? e\.message : EXPORT_FALLBACK_ERROR\)/);
  // a second click while exporting is ignored, and the busy flag is always cleared
  assert.match(table, /if \(exporting\) return;/);
  assert.match(table, /finally \{ setExporting\(false\); \}/);
});

test("[SOURCE-CONTRACT] table: search + status filters exist, and existing columns / delete / edit actions are intact", () => {
  assert.match(table, /<Input\.Search/);
  assert.match(table, /<Select/);
  for (const k of ["Campaign Name", "Products", "Period", "Status", "Action"]) assert.ok(table.includes(`title: "${k}"`), k);
  // 06B: delete now goes through a named confirmation (Modal.confirm -> deleteCampaign) and the edit button pushes the same route.
  assert.match(table, /onOk: \(\) => deleteCampaign\(record\.id\)/);
  assert.match(table, /router\.push\(`\/admin\/settings\/campaign\/\$\{record\.id\}`\)/);
});
