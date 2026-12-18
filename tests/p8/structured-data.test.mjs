// Run with: npx tsx --test tests/p8/structured-data.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import * as ns from "../../src/lib/structuredData.ts";
const {
  safeJsonLd, buildProductJsonLd, buildBreadcrumbJsonLd, buildOrganizationJsonLd, buildWebSiteJsonLd, variationDisplayPrice, STORE_CURRENCY,
} = ns.default ?? ns;

const URL_ = "https://shop.example.com/products/blue-shirt";
const product = (over = {}) => ({
  name: "Blue Shirt", slug: "blue-shirt", sku: "BS-1",
  shortDescription: "<p>Soft <b>cotton</b> shirt</p>", thumbnail: "https://img.example.com/a.jpg",
  gallery: ["https://img.example.com/a.jpg", "https://img.example.com/b.jpg", "/relative.jpg"],
  brand: { name: "Acme" },
  variations: [{ sku: "BS-1-M", price: 1000, effectivePrice: 900, inventory: { quantity: 5 } }],
  ...over,
});

test("safeJsonLd cannot be broken out of the script tag", () => {
  const out = safeJsonLd({ name: "</script><script>alert(1)</script>", x: "a&b\u2028" });
  assert.ok(!out.includes("</script>") && !out.includes("<"));
  assert.deepEqual(JSON.parse(out), { name: "</script><script>alert(1)</script>", x: "a&b\u2028" }); // round-trips exactly
});

test("single-variation product: one Offer whose price == the visible effective price", () => {
  const d = buildProductJsonLd({ product: product(), url: URL_ });
  assert.equal(d["@type"], "Product");
  assert.equal(d.offers["@type"], "Offer");
  assert.equal(d.offers.price, 900);               // effectivePrice wins, like the page
  assert.equal(d.offers.priceCurrency, STORE_CURRENCY);
  assert.equal(d.offers.availability, "https://schema.org/InStock");
  assert.equal(d.offers.sku, "BS-1-M");
  assert.deepEqual(d.image, ["https://img.example.com/a.jpg", "https://img.example.com/b.jpg"]); // dedup, relative dropped
  assert.equal(d.description, "Soft cotton shirt");
  assert.deepEqual(d.brand, { "@type": "Brand", name: "Acme" });
});

test("price precedence mirrors the PDP: effectivePrice > salePrice > price", () => {
  assert.equal(variationDisplayPrice({ price: 100, salePrice: 80, effectivePrice: 70 }), 70);
  assert.equal(variationDisplayPrice({ price: 100, salePrice: 80 }), 80);
  assert.equal(variationDisplayPrice({ price: 100, salePrice: null }), 100);
  assert.equal(variationDisplayPrice({}), undefined);
});

test("multiple variations: AggregateOffer with real low/high and per-variation availability", () => {
  const d = buildProductJsonLd({ product: product({ variations: [
    { sku: "S", price: 500, inventory: { quantity: 0 } },
    { sku: "L", price: 700, effectivePrice: 650, inventory: { quantity: 3 } },
  ] }), url: URL_ });
  assert.equal(d.offers["@type"], "AggregateOffer");
  assert.equal(d.offers.lowPrice, 500);
  assert.equal(d.offers.highPrice, 650);
  assert.equal(d.offers.offerCount, 2);
  assert.equal(d.offers.offers[0].availability, "https://schema.org/OutOfStock");
  assert.equal(d.offers.offers[1].availability, "https://schema.org/InStock");
});

test("an unavailable product (flagged, or no variations) gets NO offer — never a fake active one", () => {
  assert.equal(buildProductJsonLd({ product: product({ isUnavailable: true }), url: URL_ }).offers, undefined);
  assert.equal(buildProductJsonLd({ product: product({ variations: [] }), url: URL_ }).offers, undefined);
});

test("variations with no valid price are skipped; none valid -> no offers", () => {
  const d = buildProductJsonLd({ product: product({ variations: [{ price: "abc" }, { price: null }] }), url: URL_ });
  assert.equal(d.offers, undefined);
});

test("rating markup only with genuine data", () => {
  assert.equal(buildProductJsonLd({ product: product(), url: URL_ }).aggregateRating, undefined);
  assert.equal(buildProductJsonLd({ product: product(), url: URL_, reviewSummary: { average: 0, count: 0 } }).aggregateRating, undefined);
  assert.equal(buildProductJsonLd({ product: product(), url: URL_, reviewSummary: { average: 9, count: 3 } }).aggregateRating, undefined); // impossible rating
  const r = buildProductJsonLd({ product: product(), url: URL_, reviewSummary: { average: 4.5, count: 12 } }).aggregateRating;
  assert.deepEqual(r, { "@type": "AggregateRating", ratingValue: 4.5, reviewCount: 12, bestRating: 5, worstRating: 1 });
});

test("no invented fields: missing brand/sku/description/image/url are simply absent; nameless product -> null", () => {
  const d = buildProductJsonLd({ product: { name: "X", variations: [] } });
  for (const k of ["brand", "sku", "description", "image", "url", "offers", "aggregateRating"]) assert.equal(d[k], undefined, k);
  assert.equal(buildProductJsonLd({ product: { name: "  " } }), null);
  assert.equal(buildProductJsonLd({ product: null }), null);
});

test("internal / private fields never appear", () => {
  const d = buildProductJsonLd({ product: product({ costPrice: 400, supplier: "S", internalNotes: "secret", id: "uuid-1" }), url: URL_ });
  const text = JSON.stringify(d);
  for (const leak of ["costPrice", "supplier", "internalNotes", "secret", "uuid-1", "400"]) assert.ok(!text.includes(leak), leak);
});

test("breadcrumbs: positions are sequential, last crumb may omit its URL, <2 crumbs -> null", () => {
  const b = buildBreadcrumbJsonLd([{ name: "Home", url: "https://s.com/" }, { name: "Shirts", url: "https://s.com/categories/shirts" }, { name: "Blue Shirt" }]);
  assert.deepEqual(b.itemListElement.map((i) => i.position), [1, 2, 3]);
  assert.equal(b.itemListElement[2].item, undefined);
  assert.equal(buildBreadcrumbJsonLd([{ name: "Home" }]), null);
});

test("organization uses only configured info; social URLs must be http(s); nothing invented", () => {
  const o = buildOrganizationJsonLd({ name: "Bikubuy", url: "https://s.com", logo: "https://s.com/l.png", phone: "+8801700000000", email: "help@s.com",
    socialUrls: ["https://facebook.com/x", "https://facebook.com/x", "01700000000", "", null, "javascript:alert(1)"] });
  assert.equal(o["@type"], "OnlineStore");
  assert.deepEqual(o.sameAs, ["https://facebook.com/x"]);
  assert.equal(o.contactPoint.telephone, "+8801700000000");
  const bare = buildOrganizationJsonLd({ name: "Bikubuy" });
  for (const k of ["url", "logo", "sameAs", "contactPoint", "address", "aggregateRating"]) assert.equal(bare[k], undefined, k);
  assert.equal(buildOrganizationJsonLd({ name: " " }), null);
});

test("WebSite needs a real name and URL", () => {
  assert.deepEqual(buildWebSiteJsonLd("Bikubuy", "https://s.com"), { "@context": "https://schema.org", "@type": "WebSite", name: "Bikubuy", url: "https://s.com" });
  assert.equal(buildWebSiteJsonLd("Bikubuy", undefined), null);
});
