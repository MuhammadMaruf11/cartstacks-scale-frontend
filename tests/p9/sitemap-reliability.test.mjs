// Run with: npx tsx --test tests/p9/sitemap-reliability.test.mjs
// Runs the REAL app/sitemap.ts (and every service it calls) against a fake backend.
import test from "node:test";
import assert from "node:assert/strict";

process.env.NEXT_PRIVATE_BASE_URL = "http://api.test";
process.env.NEXT_PUBLIC_SITE_URL = "https://shop.example.com";

let backend = {};
let calls = [];
globalThis.fetch = async (url) => {
  const u = new URL(url); calls.push(u.pathname);
  const hit = backend[u.pathname];
  const r = typeof hit === "function" ? hit(u) : hit ?? { status: 404, body: {} };
  return { ok: r.status === 200, status: r.status, statusText: String(r.status), text: async () => JSON.stringify(r.body) };
};
const ok = (body) => ({ status: 200, body });
const healthy = () => ({
  "/v1/categories/tree": ok({ data: [{ slug: "shirts", children: [{ slug: "polos" }] }] }),
  "/v1/products/public": ok({ data: { data: [{ slug: "p1", updatedAt: "2026-01-01T00:00:00Z" }], meta: { totalPages: 1, total: 1, page: 1, limit: 100 } } }),
  "/v1/stores/public": ok({ data: { data: [{ slug: "shop-a" }], meta: { totalPages: 1, total: 1, page: 1, limit: 48 } } }),
  "/v1/brands/public": ok({ data: { data: [{ slug: "brand-a" }], meta: { totalPages: 1, total: 1, page: 1, limit: 60 } } }),
});

const errors = []; const origErr = console.error;
const capture = () => { errors.length = 0; console.error = (...a) => errors.push(a.map(String).join(" ")); };
const restore = () => { console.error = origErr; };

const mod = await import("../../src/app/sitemap.ts");
const sitemap = mod.default?.default ?? mod.default;
const urls = (r) => r.map((e) => e.url);

test("healthy backend: full sitemap, no errors logged", async () => {
  backend = healthy(); capture();
  try {
    const out = urls(await sitemap());
    for (const p of ["/", "/products", "/categories/shirts", "/categories/polos", "/shops/shop-a", "/brands/brand-a", "/products/p1"]) assert.ok(out.includes(`https://shop.example.com${p}`), p);
    assert.equal(errors.length, 0);
  } finally { restore(); }
});

test("CATEGORY API failure is OBSERVABLE: an error-level '[sitemap] INCOMPLETE' line names the source", async () => {
  backend = { ...healthy(), "/v1/categories/tree": { status: 500, body: {} } }; capture();
  try {
    const out = urls(await sitemap());
    assert.ok(!out.some((u) => u.includes("/categories/")));             // the gap is real…
    assert.ok(out.some((u) => u.endsWith("/products/p1")));              // …but the rest is still published (unchanged default)
    const line = errors.find((e) => e.includes("[sitemap] INCOMPLETE"));
    assert.ok(line, "an INCOMPLETE error must be logged");
    assert.match(line, /categories/);
  } finally { restore(); }
});

test("shops/brands failures are no longer silent either", async () => {
  backend = { ...healthy(), "/v1/stores/public": { status: 503, body: {} }, "/v1/brands/public": { status: 503, body: {} } }; capture();
  try {
    const out = urls(await sitemap());
    assert.ok(!out.some((u) => u.includes("/shops") || u.includes("/brands")));
    const line = errors.find((e) => e.includes("[sitemap] INCOMPLETE"));
    assert.match(line, /shops/); assert.match(line, /brands/);
  } finally { restore(); }
});

test("product API failure is logged as INCOMPLETE too", async () => {
  backend = { ...healthy(), "/v1/products/public": { status: 500, body: {} } }; capture();
  try {
    await sitemap();
    assert.match(errors.find((e) => e.includes("[sitemap] INCOMPLETE")), /products/);
  } finally { restore(); }
});

test("default = publish partial (original behaviour); SITEMAP_FAIL_ON_INCOMPLETE=true = fail closed at RUNTIME only", async () => {
  backend = { ...healthy(), "/v1/categories/tree": { status: 500, body: {} } }; capture();
  try {
    await assert.doesNotReject(() => sitemap());                            // default: unchanged
    process.env.SITEMAP_FAIL_ON_INCOMPLETE = "true";
    await assert.rejects(() => sitemap(), /Sitemap not published: catalogue source\(s\) failed \(categories\)/);
    process.env.NEXT_PHASE = "phase-production-build";                        // during `next build` it must NEVER throw
    await assert.doesNotReject(() => sitemap());
  } finally { delete process.env.SITEMAP_FAIL_ON_INCOMPLETE; delete process.env.NEXT_PHASE; restore(); }
});

test("a non-catalogue outage (campaign/FAQ/policy services) does not trigger the fail-closed mode", async () => {
  backend = healthy(); capture();
  process.env.SITEMAP_FAIL_ON_INCOMPLETE = "true";
  try { await assert.doesNotReject(() => sitemap()); } finally { delete process.env.SITEMAP_FAIL_ON_INCOMPLETE; restore(); }
});

test("an empty-but-successful category tree is NOT a failure (no error logged)", async () => {
  backend = { ...healthy(), "/v1/categories/tree": ok({ data: [] }) }; capture();
  try { await sitemap(); assert.equal(errors.filter((e) => e.includes("INCOMPLETE")).length, 0); } finally { restore(); }
});
