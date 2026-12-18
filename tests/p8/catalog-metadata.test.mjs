// Run with: npx tsx --test tests/p8/catalog-metadata.test.mjs
// Executes the REAL catalogSeo / seoServer / api() code against a FAKE backend
// (a patched global fetch). Nothing else is mocked, so this exercises the same
// path the product/category pages use for metadata and JSON-LD.
import test, { before } from "node:test";
import assert from "node:assert/strict";

process.env.NEXT_PRIVATE_BASE_URL = "http://api.test";
process.env.NEXT_PUBLIC_SITE_URL = "https://shop.example.com";

let backend = {};          // pathname -> { status, body } | function
let fetchCalls = [];
globalThis.fetch = async (url) => {
  const u = new URL(url);
  fetchCalls.push(u.pathname);
  const hit = backend[u.pathname];
  const r = typeof hit === "function" ? hit(u) : hit ?? { status: 404, body: { message: "not found" } };
  return { ok: r.status === 200, status: r.status, statusText: String(r.status), text: async () => JSON.stringify(r.body) };
};

const settings = {
  seo_setup: { metaTitle: "Bikubuy — Online Store", metaDescription: "Shop online.", metaImages: [{ images: ["https://img.example.com/default-og.jpg"] }], canonicalUrl: "" },
  basic_information: { siteName: "Bikubuy", phone: "+8801700000000", supportEmail: "help@shop.example.com", headerLogo: "https://img.example.com/logo.png" },
  social_media_link: { facebook: "https://facebook.com/bikubuy", whatsapp: "01700000000" },
};
const setSettings = () => { for (const [k, v] of Object.entries(settings)) backend[`/v1/settings/public/${k}`] = { status: 200, body: { data: { value: v } } }; };

const product = (over = {}) => ({
  id: "p-1", name: "Blue Shirt", slug: "blue-shirt", sku: "BS-1", thumbnail: "https://img.example.com/shirt.jpg",
  gallery: ["https://img.example.com/shirt.jpg", "https://img.example.com/shirt-2.jpg"],
  shortDescription: "<p>Soft cotton shirt</p>", brand: { name: "Acme" }, category: { name: "Shirts", slug: "shirts" },
  variations: [{ sku: "BS-1-M", price: 1000, effectivePrice: 900, inventory: { quantity: 4 } }],
  metaTitle: "", metaDescription: "", metaTags: [], ...over,
});
const serveProduct = (p) => { backend[`/v1/products/public/${p.slug}`] = { status: 200, body: { data: { data: p } } }; };

let cat, mod;
before(async () => {
  cat = await import("../../src/lib/catalogSeo.ts");
  cat = cat.default ?? cat;
});
const reset = () => { backend = {}; fetchCalls = []; setSettings(); };

test("PRODUCT: unique title, description, absolute canonical, OG/Twitter with the product's own image", async () => {
  reset(); serveProduct(product());
  const m = await cat.productMetadata("blue-shirt");
  assert.equal(m.title, "Blue Shirt");                                   // template adds "| Bikubuy" in the layout
  assert.equal(m.description, "Soft cotton shirt");
  assert.equal(m.alternates.canonical, "https://shop.example.com/products/blue-shirt");
  assert.equal(m.openGraph.url, "https://shop.example.com/products/blue-shirt");
  assert.equal(m.openGraph.siteName, "Bikubuy");
  assert.deepEqual(m.openGraph.images, ["https://img.example.com/shirt.jpg"]);
  assert.equal(m.twitter.card, "summary_large_image");
  assert.equal(m.robots, undefined);                                     // indexable
});

test("PRODUCT: admin SEO overrides win; a title that already has the brand isn't doubled", async () => {
  reset(); serveProduct(product({ metaTitle: "Blue Shirt by Bikubuy", metaDescription: "Custom desc", metaImage: "https://img.example.com/seo.jpg" }));
  const m = await cat.productMetadata("blue-shirt");
  assert.deepEqual(m.title, { absolute: "Blue Shirt by Bikubuy" });
  assert.equal(m.description, "Custom desc");
  assert.deepEqual(m.openGraph.images, ["https://img.example.com/seo.jpg"]);
});

test("PRODUCT: a relative / private image is never exposed — falls back to the admin-approved default", async () => {
  reset(); serveProduct(product({ thumbnail: "/uploads/private/x.jpg", gallery: [] }));
  const m = await cat.productMetadata("blue-shirt");
  assert.deepEqual(m.openGraph.images, ["https://img.example.com/default-og.jpg"]);
});

test("PRODUCT: unpublished / missing product (404) -> generic title, noindex, NO product data leaked", async () => {
  reset();
  const m = await cat.productMetadata("draft-product");
  assert.equal(m.title, "Product not found");
  assert.deepEqual(m.robots, { index: false });
  assert.equal(m.description, undefined);
  assert.equal(m.alternates, undefined);
  assert.equal(m.openGraph, undefined);
});

test("PRODUCT: backend OUTAGE (500) is not treated as 'not found' — metadata is noindex placeholder, page-level helper throws", async () => {
  reset(); backend["/v1/products/public/blue-shirt"] = { status: 500, body: { message: "db down" } };
  const m = await cat.productMetadata("blue-shirt");
  assert.deepEqual(m.robots, { index: false, follow: false });
  const seo = await import("../../src/lib/seoServer.ts");
  const { getPublicProduct } = seo.default ?? seo;
  await assert.rejects(() => getPublicProduct("blue-shirt"), (e) => e.status === 500);   // page -> 5xx, NOT a 404
  backend["/v1/products/public/blue-shirt"] = { status: 404, body: {} };
  assert.equal(await getPublicProduct("blue-shirt"), null);                              // a real 404 is still null
});

test("PRODUCT JSON-LD: price/availability agree with the visible values; genuine rating only", async () => {
  reset(); const p = product(); serveProduct(p);
  backend["/v1/reviews/product/p-1"] = { status: 200, body: { data: { summary: { average: 4.5, count: 8 }, data: [] } } };
  const ld = await cat.productStructuredData(p);
  assert.equal(ld.product["@type"], "Product");
  assert.equal(ld.product.offers.price, 900);               // PDP shows effectivePrice 900
  assert.equal(ld.product.offers.availability, "https://schema.org/InStock");
  assert.equal(ld.product.offers.priceCurrency, "BDT");
  assert.equal(ld.product.aggregateRating.reviewCount, 8);
  assert.deepEqual(ld.breadcrumb.itemListElement.map((i) => i.name), ["Home", "Shirts", "Blue Shirt"]);
  assert.equal(ld.breadcrumb.itemListElement[1].item, "https://shop.example.com/categories/shirts");
});

test("PRODUCT JSON-LD: no reviews or a failing reviews API -> no rating markup; out of stock / unavailable are honest", async () => {
  reset(); let p = product({ variations: [{ sku: "x", price: 500, inventory: { quantity: 0 } }] });
  backend["/v1/reviews/product/p-1"] = { status: 500, body: {} };
  let ld = await cat.productStructuredData(p);
  assert.equal(ld.product.aggregateRating, undefined);
  assert.equal(ld.product.offers.availability, "https://schema.org/OutOfStock");
  p = product({ isUnavailable: true });
  ld = await cat.productStructuredData(p);
  assert.equal(ld.product.offers, undefined);
});

test("CATEGORY: canonical/robots follow the listing policy; titles are unique per page; outage is not a 404", async () => {
  reset(); backend["/v1/categories/shirts"] = { status: 200, body: { data: { id: "c1", name: "Shirts", slug: "shirts", description: "<p>All shirts</p>", ancestors: [{ id: "c0", name: "Clothing", slug: "clothing" }] } } };
  const p1 = await cat.categoryMetadata("shirts", {});
  assert.equal(p1.title, "Shirts — Clothing");
  assert.equal(p1.alternates.canonical, "https://shop.example.com/categories/shirts");
  const sorted = await cat.categoryMetadata("shirts", { sortBy: "price_asc", limit: "48" });
  assert.equal(sorted.alternates.canonical, "https://shop.example.com/categories/shirts");
  const p3 = await cat.categoryMetadata("shirts", { page: "3" });
  assert.equal(p3.title, "Shirts — Clothing – Page 3");
  assert.equal(p3.alternates.canonical, "https://shop.example.com/categories/shirts?page=3");
  assert.notEqual(p1.title, p3.title);

  backend["/v1/categories/shirts"] = { status: 503, body: {} };
  assert.deepEqual((await cat.categoryMetadata("shirts", {})).robots, { index: false, follow: false });
  backend["/v1/categories/gone"] = { status: 404, body: {} };
  assert.equal((await cat.categoryMetadata("gone", {})).title, "Category not found");
});

test("CATEGORY breadcrumb JSON-LD mirrors the visible trail", () => {
  const b = cat.categoryBreadcrumb({ name: "Shirts", slug: "shirts", ancestors: [{ name: "Clothing", slug: "clothing" }] });
  assert.deepEqual(b.itemListElement.map((i) => i.name), ["Home", "All Categories", "Clothing", "Shirts"]);
});

test("no private data reaches metadata or JSON-LD even if the API payload contains it", async () => {
  reset(); const p = product({ costPrice: 450, supplierEmail: "vendor@secret.com", customerNotes: "x", internalSku: "INT-9" });
  serveProduct(p); backend["/v1/reviews/product/p-1"] = { status: 200, body: { data: { summary: { average: 5, count: 1 } } } };
  const text = JSON.stringify([await cat.productMetadata("blue-shirt"), await cat.productStructuredData(p)]);
  for (const leak of ["450", "vendor@secret.com", "customerNotes", "INT-9", "costPrice"]) assert.ok(!text.includes(leak), leak);
});
