// Mega menu data helpers (pure). Run:
//   node --import ./tests/mp00e3/register-ts-resolver.mjs --test tests/megamenu/megaMenu.test.mjs
// [EXECUTED] the real src/lib/megaMenu.ts. React markup is NOT rendered here (no node_modules/browser in the sandbox).
import test from "node:test";
import assert from "node:assert/strict";
import { buildMegaTree, flattenDescendants, unwrapList, containsActive, categoryHref } from "../../src/lib/megaMenu.ts";

const menu = [
  { name: "Men", slug: "men", children: [{ name: "Shirts", slug: "shirts", children: [{ name: "Polos", slug: "polos" }] }] },
  { name: "Women", slug: "women" },
];
const tree = [
  { id: "1", name: "Men", slug: "men", image: " https://cdn/x/men.jpg ", isActive: true, children: [{ id: "2", name: "Shirts", slug: "shirts", image: "", children: [] }] },
  { id: "3", name: "Women", slug: "women", image: null, children: [] },
];

test("hierarchy comes from the menu, images from the tree (matched by slug, trimmed)", () => {
  const out = buildMegaTree(menu, tree);
  assert.equal(out[0].image, "https://cdn/x/men.jpg");
  assert.equal(out[0].children[0].image, null); // empty string -> none
  assert.equal(out[0].children[0].children[0].slug, "polos"); // depth 3 preserved
  assert.equal(out[1].image, null);
});
test("tree failing (undefined) still yields the full menu without images", () => {
  const out = buildMegaTree(menu, undefined);
  assert.equal(out.length, 2);
  assert.ok(out.every((n) => n.image === null));
});
test("empty menu falls back to the ACTIVE tree only", () => {
  const out = buildMegaTree([], [...tree, { id: "9", name: "Hidden", slug: "hidden", isActive: false, children: [] }]);
  assert.deepEqual(out.map((n) => n.slug), ["men", "women"]);
});
test("malformed nodes are skipped, never thrown on", () => {
  assert.deepEqual(buildMegaTree([null, { name: 1 }, { name: "Ok", slug: "ok" }], null).map((n) => n.slug), ["ok"]);
});
test("unwrapList handles bare arrays and one or two envelopes", () => {
  assert.deepEqual(unwrapList([1]), [1]);
  assert.deepEqual(unwrapList({ data: [1] }), [1]);
  assert.deepEqual(unwrapList({ data: { data: [1] } }), [1]);
  assert.deepEqual(unwrapList(undefined), []);
});
test("flattenDescendants walks any depth depth-first and caps rows", () => {
  const nodes = buildMegaTree(menu, tree)[0].children; // Shirts > Polos
  const all = flattenDescendants(nodes, 8);
  assert.deepEqual(all.rows.map((r) => [r.slug, r.depth]), [["shirts", 0], ["polos", 1]]);
  assert.equal(all.truncated, false);
  const capped = flattenDescendants(nodes, 1);
  assert.equal(capped.rows.length, 1);
  assert.equal(capped.truncated, true);
});
test("routes are unchanged: /categories/<slug>; active branch detection", () => {
  assert.equal(categoryHref("men"), "/categories/men");
  const men = buildMegaTree(menu, tree)[0];
  assert.equal(containsActive(men, "/categories/polos"), true);
  assert.equal(containsActive(men, "/categories/women"), false);
});
