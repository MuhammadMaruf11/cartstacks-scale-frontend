// PHASE 06B frontend tests. Run: node --test tests/06b/campaign-delete-fe.test.mjs   (Node 22+, types stripped natively)
// [BEHAVIOUR] pure helpers executed. [SOURCE-CONTRACT] table / hook wiring read in a layout-independent form.
// There is NO rendered-browser test: antd / next / react are not installed in this environment.
import test from "node:test";
import assert from "node:assert/strict";
import { norm, stripComments, readSrc } from "../_lib/source.mjs";
import {
  DELETE_CONFIRM_BODY, DELETE_FALLBACK_ERROR, canDeleteCampaigns, deleteBlockedReason, deleteConfirmTitle, deleteErrorMessage, deleteSuccessMessage,
} from "../../src/app/admin/settings/(page-settings)/campaign/_components/campaignDelete.ts";

const DIR = "src/app/admin/settings/(page-settings)/campaign/_components";
const table = norm(stripComments(readSrc(`${DIR}/CampaignTable.tsx`)));
const hook = norm(stripComments(readSrc("src/hooks/useCampaign.ts")));
const service = norm(stripComments(readSrc("src/services/campaignService.ts")));

test("[BEHAVIOUR] confirmation title shows the campaign name; blank name falls back", () => {
  assert.equal(deleteConfirmTitle({ name: "Eid Sale" }), 'Delete campaign "Eid Sale"?');
  assert.equal(deleteConfirmTitle({ name: "  " }), 'Delete campaign "this campaign"?');
  assert.match(DELETE_CONFIRM_BODY, /products themselves, orders and customers are not affected/);
});
test("[BEHAVIOUR] a live campaign is blocked up front; others are left to the server", () => {
  assert.match(deleteBlockedReason({ name: "Live", status: "Active" }), /"Live" is live right now/);
  for (const status of ["Upcoming", "Expired", "Inactive", undefined]) assert.equal(deleteBlockedReason({ name: "X", status }), null);
});
test("[BEHAVIOUR] delete is offered only with campaigns.delete", () => {
  assert.equal(canDeleteCampaigns((k) => k === "campaigns.delete"), true);
  assert.equal(canDeleteCampaigns((k) => k === "campaigns.view" || k === "campaigns.update"), false);
  assert.equal(canDeleteCampaigns(() => false), false);
});
test("[BEHAVIOUR] success messages", () => {
  assert.equal(deleteSuccessMessage("Eid Sale", 2), 'Campaign "Eid Sale" deleted. 2 product links removed; the products are unchanged.');
  assert.equal(deleteSuccessMessage("Eid Sale", 1), 'Campaign "Eid Sale" deleted. 1 product link removed; the products are unchanged.');
  assert.equal(deleteSuccessMessage("Eid Sale", 0), 'Campaign "Eid Sale" deleted.');
  assert.equal(deleteSuccessMessage(undefined), "Campaign deleted.");
});
test("[BEHAVIOUR] error messages: server text for 409/404, friendly text for 403, fallback otherwise", () => {
  const mk = (message) => ({ response: { data: { message } } });
  assert.equal(deleteErrorMessage(mk('"Old" cannot be deleted because 2 order lines were priced through it.')), '"Old" cannot be deleted because 2 order lines were priced through it.');
  assert.equal(deleteErrorMessage(mk("PERMISSION_DENIED: missing [campaigns.delete]")), "You do not have permission to delete campaigns.");
  assert.equal(deleteErrorMessage(mk(["first", "second"])), "first");
  assert.equal(deleteErrorMessage(new Error("Network Error")), DELETE_FALLBACK_ERROR);
  assert.equal(deleteErrorMessage(undefined), DELETE_FALLBACK_ERROR);
});
test("[SOURCE-CONTRACT] table: confirm dialog with campaign name, delete gated by permission, no direct delete from the button", () => {
  assert.match(table, /Modal\.confirm\(/);
  assert.match(table, /title: deleteConfirmTitle\(record\)/);
  assert.match(table, /onOk: \(\) => deleteCampaign\(record\.id\)/);
  assert.match(table, /canDeleteCampaigns\(hasPermission\)/);
  assert.match(table, /Modal\.warning\(/);
  assert.ok(!/TableActionBtn/.test(table), "the generic 'delete this invoice' popconfirm is no longer used for campaigns");
  assert.ok(!/onClick=\{\(\) => deleteCampaign\(/.test(table));
});
test("[SOURCE-CONTRACT] hook: uses the server's message on error and the named success message", () => {
  assert.match(hook, /toast\.error\(deleteErrorMessage\(e\)\)/);
  assert.match(hook, /toast\.success\(deleteSuccessMessage\(/);
  assert.match(hook, /refreshStorefrontPromotions\(\)/);
});
test("[06A regression] export button, shared filter params and export service are intact", () => {
  assert.match(table, /campaignFilterParams\(\{ search, status \}\)/);
  assert.match(table, /campaignService\.exportCsv\(filterParams\)/);
  assert.match(table, /useCampaigns\(\{ page: 1, limit: 50, \.\.\.filterParams \}\)/);
  assert.match(table, /Export CSV/); assert.match(table, /Input\.Search/); assert.match(table, /CAMPAIGN_STATUS_OPTIONS/);
  assert.match(service, /exportCsv: async/);
  assert.match(service, /delete: async \(id: string\) =>/);
});
