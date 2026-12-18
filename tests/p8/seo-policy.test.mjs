// Run with: npx tsx --test tests/p8/seo-policy.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import * as ns from "../../src/lib/seoPolicy.ts";
// tsx loads .ts as CommonJS: named exports may sit on ns.default
const {
  listingSeo, pageNumber, plainText, clipText, absoluteImage, validCanonicalOverride,
  ROBOTS_DISALLOWED_PATHS, NOINDEX_ONLY_PATHS, PRIVATE_PATHS,
} = ns.default ?? ns;

test("clean listing URL is self-canonical and indexable", () => {
  assert.deepEqual(listingSeo({ path: "/products", query: {} }), { page: 1, noindex: false, canonicalPath: "/products", titleSuffix: "" });
});
test("sort / limit variants canonicalise to the clean URL (and stay out of the noindex bucket)", () => {
  const r = listingSeo({ path: "/categories/shoes", query: { sortBy: "price_asc", limit: "48" } });
  assert.equal(r.canonicalPath, "/categories/shoes");
  assert.equal(r.noindex, false);
});
test("page >= 2 is self-canonical with a unique title suffix (not collapsed onto page 1)", () => {
  const r = listingSeo({ path: "/categories/shoes", query: { page: "3", sortBy: "newest" } });
  assert.equal(r.canonicalPath, "/categories/shoes?page=3");
  assert.equal(r.titleSuffix, " – Page 3");
  assert.equal(r.noindex, false);
});
test("internal search results are noindex with NO canonical", () => {
  const r = listingSeo({ path: "/products", query: { search: "red shoes", page: "2" } });
  assert.equal(r.noindex, true);
  assert.equal(r.canonicalPath, undefined);
});
test("blank search does not trigger noindex; filter keys do", () => {
  assert.equal(listingSeo({ path: "/products", query: { search: "  " } }).noindex, false);
  const f = listingSeo({ path: "/shops/x", query: { brand: "nike" }, filterKeys: ["category", "brand"] });
  assert.equal(f.noindex, true);
  assert.equal(f.canonicalPath, undefined);
});
test("garbage page numbers fall back to 1", () => {
  for (const v of ["abc", "-4", "0", "1.5", "99999999", undefined, ""]) assert.equal(pageNumber(v), 1);
  assert.equal(pageNumber(["4", "5"]), 4);
});
test("plainText strips tags/scripts/entities; clipText clips on a word boundary", () => {
  assert.equal(plainText("<p>Hello&nbsp;<b>world</b> &amp; co</p><script>alert(1)</script>"), "Hello world & co");
  assert.equal(plainText(null), "");
  const long = "word ".repeat(80).trim();
  const c = clipText(long, 50);
  assert.ok(c.length <= 50 && c.endsWith("…") && !c.includes("wor…"));
  assert.equal(clipText("short", 50), "short");
});
test("images must be absolute http(s); canonical overrides must be well-formed", () => {
  assert.equal(absoluteImage("https://res.cloudinary.com/x.jpg"), "https://res.cloudinary.com/x.jpg");
  for (const v of ["/uploads/x.jpg", "javascript:alert(1)", "data:image/png;base64,AAA", "", null, undefined]) assert.equal(absoluteImage(v), undefined);
  assert.equal(validCanonicalOverride("https://shop.example.com/"), "https://shop.example.com/");
  assert.equal(validCanonicalOverride("not a url"), undefined);
});
test("private path lists are disjoint, complete and cover the sensitive areas", () => {
  for (const p of ROBOTS_DISALLOWED_PATHS) assert.ok(!NOINDEX_ONLY_PATHS.includes(p));
  for (const p of ["/admin", "/account", "/checkout", "/order-confirmation", "/login", "/wishlist", "/track-order", "/api"]) assert.ok(PRIVATE_PATHS.includes(p), p);
  // public routes must never be in the private lists
  for (const p of ["/", "/products", "/categories", "/shops", "/brands", "/about", "/contact", "/campaign", "/flash-sale"]) assert.ok(!PRIVATE_PATHS.includes(p), p);
});
