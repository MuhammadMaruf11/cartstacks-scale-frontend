// Run with: npx tsx --test tests/p9/category-indexing.test.mjs
import test from "node:test";
import assert from "node:assert/strict";

process.env.NEXT_PRIVATE_BASE_URL = "http://api.test";
process.env.NEXT_PUBLIC_SITE_URL = "https://shop.example.com";

let backend = {}; let listRequests = [];
globalThis.fetch = async (url) => {
  const u = new URL(url);
  if (u.pathname === "/v1/products/public") listRequests.push(u.search);
  const hit = backend[u.pathname];
  const r = typeof hit === "function" ? hit(u) : hit ?? { status: 404, body: {} };
  return { ok: r.status === 200, status: r.status, statusText: String(r.status), text: async () => JSON.stringify(r.body) };
};
const CAT = { id: "c1", name: "Shirts", slug: "shirts", ancestors: [] };
const list = (n, meta = {}) => ({ status: 200, body: { data: { data: Array.from({ length: n }, (_, i) => ({ slug: `p${i}` })), meta: { total: n, totalPages: n ? 1 : 0, page: 1, limit: 12, ...meta } } } });
const setup = (productList) => { listRequests = []; backend = { "/v1/categories/shirts": { status: 200, body: { data: CAT } }, "/v1/products/public": productList, "/v1/settings/public/seo_setup": { status: 200, body: { data: { value: {} } } }, "/v1/settings/public/basic_information": { status: 200, body: { data: { value: { siteName: "Bikubuy" } } } } }; };

const cat = await import("../../src/lib/catalogSeo.ts");
const catalog = cat.default ?? cat;
const cl = await import("../../src/lib/categoryListing.ts");
const listing = cl.default ?? cl;

test("shared query = what the category page has always sent (same keys, order, defaults)", () => {
  assert.deepEqual(listing.categoryListQuery("c1", {}), { categoryId: "c1", page: 1, limit: 12, sortBy: "newest" });
  assert.deepEqual(Object.keys(listing.categoryListQuery("c1", {})), ["categoryId", "page", "limit", "sortBy"]);
  assert.deepEqual(listing.categoryListQuery("c1", { page: "3", limit: "24", sortBy: "price_asc" }), { categoryId: "c1", page: 3, limit: 24, sortBy: "price_asc" });
  assert.equal(listing.categoryListQuery("c1", { sortBy: "evil" }).sortBy, "newest");
  assert.equal(listing.categoryListQuery("c1", { page: "-2" }).page, 1);
});

test("metadata asks the backend for EXACTLY the page's request (so it can be served from the same cached lookup)", async () => {
  setup(list(5));
  await catalog.categoryMetadata("shirts", { page: "2", sortBy: "price_desc", limit: "24" });
  assert.equal(listRequests.length, 1);
  assert.equal(listRequests[0], "?" + new URLSearchParams(listing.categoryListQuery("c1", { page: "2", sortBy: "price_desc", limit: "24" })).toString());
});

test("a category WITH products stays indexable with its canonical", async () => {
  setup(list(5));
  const m = await catalog.categoryMetadata("shirts", {});
  assert.equal(m.robots, undefined);
  assert.equal(m.alternates.canonical, "https://shop.example.com/categories/shirts");
});

test("an EMPTY category is noindex,follow with NO canonical", async () => {
  setup(list(0));
  const m = await catalog.categoryMetadata("shirts", {});
  assert.deepEqual(m.robots, { index: false, follow: true });
  assert.equal(m.alternates, undefined);
});

test("an OUT-OF-RANGE page (no products shown) is noindex; an in-range page 2 keeps its own canonical", async () => {
  setup(list(0, { total: 30, totalPages: 3 }));
  let m = await catalog.categoryMetadata("shirts", { page: "99" });
  assert.deepEqual(m.robots, { index: false, follow: true });
  assert.equal(m.alternates, undefined);

  setup(list(12, { total: 30, totalPages: 3, page: 2 }));
  m = await catalog.categoryMetadata("shirts", { page: "2" });
  assert.equal(m.robots, undefined);
  assert.equal(m.alternates.canonical, "https://shop.example.com/categories/shirts?page=2");
});

test("UNKNOWN is indexable: if the product-list request FAILS, the category is NOT noindexed (an outage must not de-index)", async () => {
  for (const status of [500, 503, 404]) {
    setup({ status, body: {} });
    const m = await catalog.categoryMetadata("shirts", {});
    assert.equal(m.robots, undefined, `status ${status}`);
    assert.equal(m.alternates.canonical, "https://shop.example.com/categories/shirts");
  }
});

test("malformed meta (defaults to zeros) can never noindex a category that HAS products", async () => {
  setup({ status: 200, body: { data: { data: [{ slug: "p1" }, { slug: "p2" }] } } });   // no meta at all
  const m = await catalog.categoryMetadata("shirts", {});
  assert.equal(m.robots, undefined);
});

test("the pure rule", () => {
  const thin = listing.listingIsThin;
  assert.equal(thin({ page: 1, itemCount: 0, total: 0 }), true);
  assert.equal(thin({ page: 1, itemCount: 0, total: 5 }), false);   // page 1 empty but API says products exist -> unknown, keep
  assert.equal(thin({ page: 7, itemCount: 0, total: 30 }), true);
  assert.equal(thin({ page: 2, itemCount: 3, total: 0 }), false);
  assert.equal(thin({ page: 1, itemCount: 4, total: 4 }), false);
});

test("search/sort variants: sort/limit consolidate to the clean canonical and are not thinned", async () => {
  setup(list(5));
  const m = await catalog.categoryMetadata("shirts", { sortBy: "price_asc", limit: "48" });
  assert.equal(m.alternates.canonical, "https://shop.example.com/categories/shirts");
  assert.equal(m.robots, undefined);
});
