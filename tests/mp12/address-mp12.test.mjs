// MINI PHASE 12 - Bangladesh cascading address.
//   node --import ./tests/mp12/register-ts-resolver.mjs --test tests/mp12/address-mp12.test.mjs
// Sections are labelled by what they really are:
//   [EXECUTED]     the real src/lib/bdAddress/*.ts runs under node (dataset, filtering, clearing, validation, zones, formatting)
//   [SOURCE-LEVEL] JSX / wiring pinned by reading the source. There is NO browser, NO node_modules, NO `next build`/tsc/eslint and
//                  NO backend or database in the sandbox, so nothing here renders a component or calls an API.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { BD_DIVISIONS, BD_DISTRICTS, BD_THANAS } from "../../src/lib/bdAddress/bd-address.data.ts";
import {
  getDistrictsByDivision, getThanasByDistrict, validateAddressSelection, resolveAddressSelection, sanitizeSelection,
  applySelectionChange, buildOrderAddressSnapshot,
} from "../../src/lib/bdAddress/bd-address.util.ts";
import { visibleZonesFor, hasZoneHierarchy } from "../../src/lib/bdAddress/zones.ts";
import { composeShippingAddress } from "../../src/lib/bdAddress/format.ts";

const read = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");
const code = (t) => t.replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const form = read("app/(pages)/checkout/_components/ShippingForm.tsx");
const index = read("app/(pages)/checkout/_components/index.tsx");
const schema = read("app/(pages)/checkout/_components/index.schema.ts");
const profile = read("app/(pages)/account/profile/page.tsx");
const comp = read("components/common/BdAddressFields.tsx");
const ordersSvc = read("services/ordersService.ts");
const accountSvc = read("services/accountService.ts");

// ------------------------------------------------------------------ dataset [EXECUTED]
test("[EXECUTED] 8 divisions, 64 districts, 495 upazilas + metropolitan thanas; same data module as the backend (pinned SHA-256)", () => {
  assert.equal(BD_DIVISIONS.length, 8);
  assert.equal(BD_DISTRICTS.length, 64);
  assert.equal(BD_THANAS.filter((t) => t.type === "upazila").length, 495);
  const sha = createHash("sha256").update(readFileSync(new URL("../../src/lib/bdAddress/bd-address.data.ts", import.meta.url))).digest("hex");
  assert.equal(sha, "843e82c9e536b11317841be3fe6776870b363baafff44d7a3f1df44db8fedd59", "must equal the backend's pinned hash");
});
test("[EXECUTED] integrity: unique ids, no orphans, every division/district populated", () => {
  for (const arr of [BD_DIVISIONS, BD_DISTRICTS, BD_THANAS]) assert.equal(new Set(arr.map((x) => x.id)).size, arr.length);
  const div = new Set(BD_DIVISIONS.map((d) => d.id)), dist = new Set(BD_DISTRICTS.map((d) => d.id));
  assert.ok(BD_DISTRICTS.every((d) => div.has(d.divisionId)));
  assert.ok(BD_THANAS.every((t) => dist.has(t.districtId)));
  assert.ok(BD_DIVISIONS.every((d) => getDistrictsByDivision(d.id).length > 0));
  assert.ok(BD_DISTRICTS.every((d) => getThanasByDistrict(d.id).length > 0)); // no artificial per-district minimum
});
test("[EXECUTED] Division -> District and District -> Thana filtering", () => {
  assert.deepEqual(getDistrictsByDivision("sylhet-division").map((d) => d.name), ["Habiganj", "Moulvibazar", "Sunamganj", "Sylhet"]);
  assert.ok(!getDistrictsByDivision("dhaka-division").some((d) => d.name === "Sylhet"));
  assert.ok(getThanasByDistrict("gazipur").some((t) => t.name === "Kaliakair"));
  assert.ok(!getThanasByDistrict("gazipur").some((t) => t.name === "Savar"));
  assert.deepEqual(getThanasByDistrict("none"), []);
});
test("[EXECUTED] clearing dependent selections after a parent change; chain validity", () => {
  const full = { divisionId: "dhaka-division", districtId: "gazipur", thanaId: "gazipur.kaliakair" };
  assert.deepEqual(applySelectionChange(full, "division", "rangpur-division"), { divisionId: "rangpur-division", districtId: undefined, thanaId: undefined });
  assert.deepEqual(applySelectionChange(full, "district", "dhaka"), { divisionId: "dhaka-division", districtId: "dhaka", thanaId: undefined });
  assert.deepEqual(applySelectionChange(full, "division", "dhaka-division"), full);
  assert.equal(validateAddressSelection({ divisionId: "sylhet-division", districtId: "gazipur", thanaId: "gazipur.kaliakair" }, { requireAll: true }).ok, false);
  assert.equal(validateAddressSelection(full, { requireAll: true }).ok, true);
  assert.equal(validateAddressSelection({}, { requireAll: true }).problems.length, 3);
});
test("[EXECUTED] legacy / stale saved values load without throwing and never yield an invalid combination", () => {
  assert.deepEqual(sanitizeSelection(null), { selection: {}, dropped: false });
  assert.deepEqual(sanitizeSelection({ divisionId: null, districtId: null, thanaId: null }), { selection: {}, dropped: false });
  const stale = sanitizeSelection({ divisionId: "dhaka-division", districtId: "gazipur", thanaId: "gone.thana" });
  assert.deepEqual(stale, { selection: { divisionId: "dhaka-division", districtId: "gazipur" }, dropped: true });
  assert.equal(sanitizeSelection({ divisionId: "x", districtId: "y", thanaId: "z" }).dropped, true);
  assert.doesNotThrow(() => sanitizeSelection({ divisionId: 5, districtId: {}, thanaId: [] }));
});

// ------------------------------------------------------------------ order address text + snapshot [EXECUTED]
test("[EXECUTED] checkout address text: '<address>, <Thana>, <District>, <Division>' from official names", () => {
  const sel = { divisionId: "dhaka-division", districtId: "dhaka", thanaId: "dhaka.dhanmondi" };
  assert.equal(composeShippingAddress(sel, "  House 5, Road 3 "), "House 5, Road 3, Dhanmondi, Dhaka, Dhaka");
  assert.equal(composeShippingAddress({}, "House 5"), "House 5");
  const snap = buildOrderAddressSnapshot(sel, "House 5, Road 3");
  assert.deepEqual([snap.division, snap.district, snap.thana, snap.addressLine], ["Dhaka", "Dhaka", "Dhanmondi", "House 5, Road 3"]);
});

// ------------------------------------------------------------------ delivery-zone logic [EXECUTED]
const Z = (id, division, district) => ({ id, zoneName: id, division, district });
test("[EXECUTED] zones: untagged store keeps the flat list; nothing offered before a selection when zones are tagged", () => {
  const flat = [Z("a"), Z("b")];
  assert.equal(hasZoneHierarchy(flat), false);
  assert.deepEqual(visibleZonesFor(flat, {}).map((z) => z.id), ["a", "b"]);
  const tagged = [Z("dhk", "Dhaka", "Dhaka"), Z("gzp", "Dhaka", "Gazipur"), Z("ctg", "Chattogram", null)];
  assert.deepEqual(visibleZonesFor(tagged, {}), []);
  assert.deepEqual(visibleZonesFor(tagged, { divisionId: "dhaka-division" }), [], "district required when the division has district-tagged zones");
});
test("[EXECUTED] zones: narrowed by division + district exactly like the previous behaviour; alias spellings match", () => {
  const tagged = [Z("dhk", "Dhaka", "Dhaka"), Z("gzp", "Dhaka", "Gazipur"), Z("ctg", "Chittagong", null), Z("cml", "Chittagong", "Comilla")];
  assert.deepEqual(visibleZonesFor(tagged, { divisionId: "dhaka-division", districtId: "gazipur" }).map((z) => z.id), ["gzp"]);
  assert.deepEqual(visibleZonesFor(tagged, { divisionId: "dhaka-division", districtId: "sylhet" }).map((z) => z.id), [], "no zone configured for that district");
  assert.deepEqual(visibleZonesFor(tagged, { divisionId: "chattogram-division", districtId: "cumilla" }).map((z) => z.id), ["cml"]);
  const divisionOnly = [Z("ctg", "Chattogram", null)];
  assert.deepEqual(visibleZonesFor(divisionOnly, { divisionId: "chattogram-division" }).map((z) => z.id), ["ctg"]);
});
test("[EXECUTED] changing division/district drops a zone that is no longer offered (the form effect uses this list)", () => {
  const tagged = [Z("dhk", "Dhaka", "Dhaka"), Z("syl", "Sylhet", "Sylhet")];
  const before = visibleZonesFor(tagged, { divisionId: "dhaka-division", districtId: "dhaka" });
  const after = visibleZonesFor(tagged, applySelectionChange({ divisionId: "dhaka-division", districtId: "dhaka" }, "division", "sylhet-division"));
  assert.ok(before.some((z) => z.id === "dhk") && !after.some((z) => z.id === "dhk"));
});

// ------------------------------------------------------------------ shared component [SOURCE-LEVEL]
test("[SOURCE-LEVEL] one shared component: searchable, clearable, keyboard-accessible antd selects with labels bound by id", () => {
  assert.equal((comp.match(/<Select\b/g) ?? []).length, 3);
  assert.equal((comp.match(/showSearch/g) ?? []).length, 3);
  assert.equal((comp.match(/allowClear/g) ?? []).length, 3);
  for (const lvl of ["division", "district", "thana"]) assert.match(comp, new RegExp(`htmlFor=\\{\`\\$\\{idPrefix\\}-${lvl}\``));
  assert.match(comp, /applySelectionChange\(value, level, v\)/, "parent change clears children through the tested helper");
  assert.match(comp, /disabled=\{disabled \|\| !value\.districtId\}/);
  assert.match(comp, /getDistrictsByDivision\(value\.divisionId\)/);
  assert.match(comp, /getThanasByDistrict\(value\.districtId\)/);
  assert.match(comp, /No matching thana \/ upazila/, "empty-search state");
});
test("[SOURCE-LEVEL] responsive: one column on phones, Division | District on one row from sm, Thana on its own row", () => {
  assert.match(comp, /grid grid-cols-1 sm:grid-cols-2 gap-x-4/);
  assert.match(comp, /className="mb-3 sm:col-span-2"/);
  assert.doesNotMatch(code(comp), /(^|[\s"'`])grid-cols-[2-9]\b/);
  assert.doesNotMatch(code(comp), /\bw-\[\d+px\]/);
});
test("[SOURCE-LEVEL] data is bundled: no network call, so there is no loading/failed-fetch state to get stuck in", () => {
  assert.doesNotMatch(code(comp), /fetch\(|axios|useQuery|clientApi/);
  assert.match(comp, /notice \?/, "non-blocking notice for stale saved values");
});

// ------------------------------------------------------------------ checkout [SOURCE-LEVEL]
test("[SOURCE-LEVEL] checkout uses the shared component; the old dataset-less division/district/cityArea logic is gone", () => {
  assert.match(form, /import BdAddressFields from "@\/components\/common\/BdAddressFields"/);
  assert.match(form, /<BdAddressFields/);
  const c = code(form + index + schema);
  assert.doesNotMatch(c, /cityArea|districtsForDivision|selectedDivision|selectedDistrict\b|divisionDistrictRow/);
});
test("[SOURCE-LEVEL] checkout schema: Division / District / Thana required, chain refined, other rules untouched", () => {
  assert.match(schema, /divisionId: z\.string\(\)\.min\(1, "Division is required"\)/);
  assert.match(schema, /districtId: z\.string\(\)\.min\(1, "District is required"\)/);
  assert.match(schema, /thanaId: z\.string\(\)\.min\(1, "Thana\/Upazila is required"\)/);
  assert.match(schema, /validateAddressSelection\(/);
  assert.match(schema, /address: z\.string\(\)\.min\(5, "Address is too short"\)/);
  assert.match(schema, /phone: z\.string\(\)\.regex\(\/\^01\[3-9\]\\d\{8\}\$\//);
  assert.match(schema, /deliveryZoneId: z\.string\(\)\.min\(1, "Please select a delivery area"\)/);
});
test("[SOURCE-LEVEL] the full Address field is still its own field, below the dropdowns", () => {
  const block = form.slice(form.indexOf('data-testid="checkout-grid-address"'));
  assert.ok(block.indexOf("<BdAddressFields") < block.indexOf('name="address"'));
  assert.match(form, /label="Address" required/);
});
test("[SOURCE-LEVEL] checkout submit sends shippingAddress text + structured ids; pricing/COD/payment payload keys unchanged", () => {
  assert.match(index, /shippingAddress: composeShippingAddress\(addressSel, data\.address\)/);
  assert.match(index, /address: \{ \.\.\.addressSel, line: data\.address\.trim\(\) \}/);
  for (const k of ["customerName:", "customerPhone:", "customerEmail:", "deliveryZoneId: data.deliveryZoneId", "paymentGateway: selectedMethod.name"]) assert.ok(index.includes(k), k);
  assert.doesNotMatch(code(index), /deliveryCharge|codFee|platformFee/, "no client-side money is sent");
  assert.match(ordersSvc, /address\?: \{ divisionId: string; districtId: string; thanaId: string; line\?: string \}/);
});
test("[SOURCE-LEVEL] delivery-zone narrowing goes through the tested helper; zone auto-select/reset effect still present", () => {
  assert.match(form, /zonesForCodCategory\(zones, deliveryCategory === "INSIDE_DHAKA"\)/);
  assert.match(form, /visibleZones\.length === 1 \? visibleZones\[0\]\.id : ""/);
  assert.match(form, /No active delivery zone is configured for this address type/);
  assert.match(form, /checkoutService\.quote/);
  assert.match(form, /key=\{|FormRadioGroupInput/);
});
test("[SOURCE-LEVEL] saved profile prefill: structured ids sanitised, legacy profile leaves dropdowns empty, never written back", () => {
  assert.match(form, /sanitizeSelection\(\{\s*divisionId: defaultProfile\.addressDivisionId/);
  assert.match(form, /if \(!getValues\("divisionId"\) && saved\.selection\.divisionId\)/);
  assert.doesNotMatch(code(form), /updateProfile|accountService/);
});

// ------------------------------------------------------------------ profile [SOURCE-LEVEL]
test("[SOURCE-LEVEL] profile uses the same component, optional (no asterisk), address textarea unchanged", () => {
  assert.match(profile, /<BdAddressFields[\s\S]*?required=\{false\}/);
  assert.match(profile, /name="address"/);
  assert.match(profile, /Default Shipping Address/);
});
test("[SOURCE-LEVEL] profile loads saved selection through sanitizeSelection and explains legacy / stale data without crashing", () => {
  assert.match(profile, /sanitizeSelection\(\{\s*divisionId: profile\?\.addressDivisionId/);
  assert.match(profile, /entered before area selection existed/);
  assert.match(profile, /could not be matched/);
});
test("[SOURCE-LEVEL] profile saves the area only when the customer changed it (untouched/legacy/stale data is never rewritten); cleared = null", () => {
  assert.match(profile, /draft !== null && !sameSelection\(draft, stored\.selection\)/);
  assert.match(profile, /payload\.addressDivisionId = draft\.divisionId \|\| null/);
  assert.match(profile, /payload\.addressThanaId = draft\.thanaId \|\| null/);
  assert.match(profile, /validateAddressSelection\(draft\)/);
  assert.match(profile, /onSuccess: \(\) => setDraft\(null\)/);
  assert.match(accountSvc, /addressThanaId\?: string \| null/);
});

// ------------------------------------------------------------------ scope guards [SOURCE-LEVEL]
test("[SOURCE-LEVEL] COD Fee, summary and payment code are untouched by this phase", () => {
  const summary = code(read("app/(pages)/checkout/_components/CartSummary.tsx"));
  assert.match(summary, /COD Fee/);
  assert.doesNotMatch(summary, /thana|upazila|bdAddress/i);
  assert.match(form, /Payment Options/);
  assert.match(form, /paymentMethods\.map/);
});
test("[SOURCE-LEVEL] admin order form and Mini Phase 13 are not touched", () => {
  const admin = read("app/admin/sales/_components/OrderForm/OrderForm.tsx");
  assert.doesNotMatch(admin, /bdAddress|BdAddressFields/);
});
