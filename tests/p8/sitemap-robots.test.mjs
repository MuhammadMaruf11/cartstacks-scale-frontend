// Run with: npx tsx --test tests/p8/sitemap-robots.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import * as sb from "../../src/lib/sitemapBuilder.ts";
const { buildSitemap, MAX_SITEMAP_URLS } = sb.default ?? sb;

const BASE = "https://shop.example.com";
const deps = (over = {}) => ({
  siteUrl: BASE,
  fetchProductPage: async () => ({ data: [], meta: { totalPages: 1 } }),
  getCategoryTree: async () => [],
  getShopSlugs: async () => [],
  getBrandSlugs: async () => [],
  getPolicyPaths: async () => [],
  hasAbout: async () => false,
  hasFaqs: async () => false,
  hasActiveCampaign: async () => false,
  hasActiveFlashSale: async () => false,
  warn: () => {},
  ...over,
});
const urls = async (o) => (await buildSitemap(deps(o))).map((e) => e.url);

test("minimal store: homepage, product listing and contact only (no placeholder / empty pages)", async () => {
  assert.deepEqual(await urls(), [`${BASE}/`, `${BASE}/products`, `${BASE}/contact`]);
});

test("without NEXT_PUBLIC_SITE_URL the sitemap is EMPTY and warns (never relative URLs)", async () => {
  const warnings = [];
  const out = await buildSitemap(deps({ siteUrl: "", warn: (m) => warnings.push(m) }));
  assert.deepEqual(out, []);
  assert.match(warnings[0], /NEXT_PUBLIC_SITE_URL/);
});

test("content pages appear only when they have real content; campaign/flash only while running", async () => {
  const u = await urls({ hasAbout: async () => true, hasFaqs: async () => true, getPolicyPaths: async () => ["/terms", "/privacy"], hasActiveCampaign: async () => true, hasActiveFlashSale: async () => true });
  for (const p of ["/about", "/queries", "/terms", "/privacy", "/campaign", "/flash-sale"]) assert.ok(u.includes(`${BASE}${p}`), p);
  const none = await urls();
  for (const p of ["/about", "/queries", "/terms", "/campaign", "/flash-sale"]) assert.ok(!none.includes(`${BASE}${p}`), p);
});

test("never lists private, duplicate-listing or parameterised URLs", async () => {
  const u = await urls({ getShopSlugs: async () => ["s1"], getBrandSlugs: async () => ["b1"], getCategoryTree: async () => [{ slug: "c1", children: [{ slug: "c2" }] }],
    fetchProductPage: async () => ({ data: [{ slug: "p1" }], meta: { totalPages: 1 } }) });
  for (const bad of ["/admin", "/account", "/checkout", "/cart", "/login", "/wishlist", "/track-order", "/api", "/order-confirmation", "/categories"]) {
    assert.ok(!u.includes(`${BASE}${bad}`), bad);
  }
  assert.ok(u.every((x) => !x.includes("?")), "no query-string URLs");
  assert.ok(u.includes(`${BASE}/categories/c2`), "nested categories included");
  assert.ok(u.includes(`${BASE}/shops`) && u.includes(`${BASE}/shops/s1`) && u.includes(`${BASE}/brands/b1`));
});

test("/shops and /brands directories are omitted when empty", async () => {
  const u = await urls();
  assert.ok(!u.includes(`${BASE}/shops`) && !u.includes(`${BASE}/brands`));
});

test("walks every product page; lastModified only from real, valid updatedAt", async () => {
  const pages = { 1: [{ slug: "a", updatedAt: "2026-01-02T00:00:00Z" }, { slug: "b" }], 2: [{ slug: "c", updatedAt: "garbage" }] };
  const out = await buildSitemap(deps({ fetchProductPage: async (p) => ({ data: pages[p] ?? [], meta: { totalPages: 2 } }) }));
  const by = Object.fromEntries(out.map((e) => [e.url, e]));
  assert.equal(by[`${BASE}/products/a`].lastModified.toISOString(), "2026-01-02T00:00:00.000Z");
  assert.equal(by[`${BASE}/products/b`].lastModified, undefined);   // not invented
  assert.equal(by[`${BASE}/products/c`].lastModified, undefined);   // invalid date dropped
});

test("a failing source is logged (never silent) and does not discard the rest", async () => {
  const warnings = [];
  const out = await buildSitemap(deps({
    warn: (m) => warnings.push(m),
    getCategoryTree: async () => { throw new Error("boom"); },
    fetchProductPage: async (p) => { if (p === 2) throw new Error("down"); return { data: [{ slug: "a" }], meta: { totalPages: 3 } }; },
  }));
  assert.ok(out.some((e) => e.url.endsWith("/products/a")));
  assert.ok(warnings.some((w) => /categories failed/.test(w)));
  assert.ok(warnings.some((w) => /product page 2 failed/.test(w)));
});

test("slugs are URL-encoded; duplicates removed; the 50,000 limit is enforced with a warning", async () => {
  const u = await urls({ fetchProductPage: async () => ({ data: [{ slug: "a b" }, { slug: "a b" }], meta: { totalPages: 1 } }) });
  assert.equal(u.filter((x) => x.includes("/products/")).length, 1);
  assert.ok(u.includes(`${BASE}/products/a%20b`));

  const warnings = [];
  const big = Array.from({ length: 100 }, (_, i) => ({ slug: `p${i}` }));
  const out = await buildSitemap(deps({ warn: (m) => warnings.push(m), fetchProductPage: async (p) => ({ data: big.map((b) => ({ slug: `${b.slug}-${p}` })), meta: { totalPages: 10_000 } }) }));
  assert.equal(out.length, MAX_SITEMAP_URLS);
  assert.ok(warnings.some((w) => /50000-URL file limit/.test(w)));
});

test("robots.txt: disallows only private areas; keeps assets/queries crawlable; points at the sitemap", async () => {
  process.env.NEXT_PUBLIC_SITE_URL = BASE;
  const mod = await import("../../src/app/robots.ts");
  const robots = (mod.default?.default ?? mod.default)();
  const rule = Array.isArray(robots.rules) ? robots.rules[0] : robots.rules;
  assert.equal(rule.allow, "/");
  for (const p of ["/admin", "/account", "/checkout", "/order-confirmation", "/login", "/api"]) assert.ok(rule.disallow.includes(p), p);
  for (const p of ["/", "/products", "/categories", "/_next", "/wishlist", "/track-order"]) assert.ok(!rule.disallow.includes(p), p);
  assert.ok(rule.disallow.every((d) => !d.includes("?") && !d.includes("*")), "no blanket query-parameter blocking");
  assert.equal(robots.sitemap, `${BASE}/sitemap.xml`);
});
