// PHASE 06C frontend tests. Run: node --test tests/06c/campaign-overlap-fe.test.mjs   (Node 22+, types stripped natively)
// No rendered-browser test: antd / next / react are not installed in this environment.
import test from "node:test";
import assert from "node:assert/strict";
import { norm, stripComments, readSrc } from "../_lib/source.mjs";
import { overlapBadgeText, overlapDetail, overlapNames, overlapSaveWarning } from "../../src/app/admin/settings/(page-settings)/campaign/_components/campaignOverlap.ts";

const DIR = "src/app/admin/settings/(page-settings)/campaign/_components";
const table = norm(stripComments(readSrc(`${DIR}/CampaignTable.tsx`)));
const hook = norm(stripComments(readSrc("src/hooks/useCampaign.ts")));

test("[BEHAVIOUR] names: blanks and bad input are ignored", () => {
  assert.deepEqual(overlapNames(undefined), []);
  assert.deepEqual(overlapNames("x"), []);
  assert.deepEqual(overlapNames([{ id: "1", name: " Eid " }, { id: "2", name: "  " }, { id: "3" }, null]), ["Eid"]);
});
test("[BEHAVIOUR] badge text: none / singular / plural", () => {
  assert.equal(overlapBadgeText([]), null);
  assert.equal(overlapBadgeText([{ name: "A" }]), "Overlaps 1 campaign");
  assert.equal(overlapBadgeText([{ name: "A" }, { name: "B" }]), "Overlaps 2 campaigns");
});
test("[BEHAVIOUR] detail names the overlapping campaigns, truncates after three, explains the effect", () => {
  assert.equal(overlapDetail([]), null);
  assert.match(overlapDetail([{ name: "Eid" }]), /same time as "Eid"\. The storefront campaign page shows only one/);
  assert.match(overlapDetail([{ name: "A" }, { name: "B" }, { name: "C" }, { name: "D" }, { name: "E" }]), /"A", "B", "C" and 2 more/);
});
test("[BEHAVIOUR] save warning: null with no overlap, otherwise says the save succeeded", () => {
  assert.equal(overlapSaveWarning("X", []), null);
  assert.match(overlapSaveWarning("Winter", [{ name: "Eid" }]), /^"Winter" was saved\. Runs at the same time as "Eid"/);
  assert.match(overlapSaveWarning(undefined, [{ name: "Eid" }]), /^This campaign was saved\./);
});
test("[SOURCE-CONTRACT] table shows the overlap badge with tooltip; hook warns after create AND update without blocking", () => {
  assert.match(table, /overlapBadgeText\(record\.overlaps\)/);
  assert.match(table, /<Tooltip title=\{overlapDetail\(record\.overlaps\)\}>/);
  assert.equal((hook.match(/overlapSaveWarning\(res\?\.data\?\.name, res\?\.data\?\.overlaps\)/g) || []).length, 2);
  assert.ok(!/toast\.error\([^)]*overlap/i.test(hook), "overlap is never an error");
});
test("[06A/06B regression] export, filters and the named delete confirmation are intact", () => {
  assert.match(table, /campaignService\.exportCsv\(filterParams\)/);
  assert.match(table, /useCampaigns\(\{ page: 1, limit: 50, \.\.\.filterParams \}\)/);
  assert.match(table, /title: deleteConfirmTitle\(record\)/);
  assert.match(table, /canDeleteCampaigns\(hasPermission\)/);
  assert.match(hook, /toast\.error\(deleteErrorMessage\(e\)\)/);
});
