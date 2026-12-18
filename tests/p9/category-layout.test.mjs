// Run with: npx tsx --test tests/p9/category-layout.test.mjs
// Executes the REAL layout + seoServer + api() against a fake backend (patched
// fetch). `next/navigation` is stubbed: its notFound() throws a 404-digest error.
import test from "node:test";
import assert from "node:assert/strict";

process.env.NEXT_PRIVATE_BASE_URL = "http://api.test";
process.env.NEXT_PUBLIC_SITE_URL = "https://shop.example.com";

let backend = {};
globalThis.fetch = async (url) => {
  const hit = backend[new URL(url).pathname] ?? { status: 404, body: {} };
  return { ok: hit.status === 200, status: hit.status, statusText: String(hit.status), text: async () => JSON.stringify(hit.body) };
};

const mod = await import("../../src/app/(pages)/categories/[slug]/layout.tsx");
const Layout = (mod.default?.default ?? mod.default);
const render = (slug) => Layout({ children: "CHILD", params: Promise.resolve({ slug }) });
const isNotFound = (e) => e?.digest === "NEXT_HTTP_ERROR_FALLBACK;404";

test("a MISSING category triggers notFound() in the layout (before the loading.tsx Suspense boundary) -> real 404", async () => {
  backend = { "/v1/categories/gone": { status: 404, body: { message: "nf" } } };
  await assert.rejects(() => render("gone"), isNotFound);
});

test("an existing category renders its children untouched (no extra markup)", async () => {
  backend = { "/v1/categories/shirts": { status: 200, body: { data: { id: "c1", name: "Shirts", slug: "shirts" } } } };
  const out = await render("shirts");
  assert.equal(out.props.children, "CHILD");           // a bare fragment around the children
});

test("a backend OUTAGE is NOT a 404: the layout throws the upstream error (-> 5xx), never notFound()", async () => {
  for (const status of [500, 502, 503]) {
    backend = { "/v1/categories/shirts": { status, body: {} } };
    await assert.rejects(() => render("shirts"), (e) => !isNotFound(e) && e.status === status);
  }
});

test("network failure is also not a 404", async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error("ECONNREFUSED"); };
  try { await assert.rejects(() => render("shirts"), (e) => !isNotFound(e)); } finally { globalThis.fetch = real; }
});
