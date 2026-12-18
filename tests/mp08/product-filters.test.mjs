// Mini Phase 08 - filter state logic + wiring. Run: node --test tests/mp08/product-filters.test.mjs
// [EXECUTED]     src/lib/productFilters.ts (pure) run under node.
// [SOURCE-LEVEL] reads products/page.tsx, ProductComp and ProductFilters.tsx: checks wiring only (rendering is covered by
//                tests/mp08/filters.browser.test.mjs, which runs in Chromium).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const F = await import("../../src/lib/productFilters.ts");
const src = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const U1 = "00000000-0000-4000-8000-000000000001";
const U2 = "00000000-0000-4000-8000-000000000002";

test("[EXECUTED] parseFilters keeps valid values and drops malformed ones", () => {
  assert.deepEqual(F.parseFilters({ categoryId: U1, brandId: U2, minPrice: "100", maxPrice: "0500", stockStatus: "in_stock" }), { categoryId: U1, brandId: U2, minPrice: "100", maxPrice: "500", stockStatus: "in_stock" });
  assert.deepEqual(F.parseFilters({ categoryId: "nope", brandId: "1", minPrice: "1.5", maxPrice: "-1", stockStatus: "low_stock" }), {});
  assert.deepEqual(F.parseFilters({ minPrice: "900", maxPrice: "100" }), {}, "inverted range is dropped");
  assert.deepEqual(F.parseFilters({ categoryId: [U1, U2] }), { categoryId: U1 }, "repeated param -> first");
  assert.deepEqual(F.parseFilters(new URLSearchParams(`stockStatus=out_of_stock&minPrice=5`)), { minPrice: "5", stockStatus: "out_of_stock" });
});

test("[EXECUTED] countActiveFilters: price range counts once", () => {
  assert.equal(F.countActiveFilters({}), 0);
  assert.equal(F.countActiveFilters({ minPrice: "1", maxPrice: "9" }), 1);
  assert.equal(F.countActiveFilters({ maxPrice: "9" }), 1);
  assert.equal(F.countActiveFilters({ categoryId: U1, brandId: U2, minPrice: "1", stockStatus: "in_stock" }), 4);
});

test("[EXECUTED] toApiParams only emits the five supported API params", () => {
  assert.deepEqual(F.toApiParams({ categoryId: U1, minPrice: "5", stockStatus: "in_stock" }), { categoryId: U1, minPrice: "5", stockStatus: "in_stock" });
  assert.deepEqual(F.toApiParams({}), {});
  assert.deepEqual([...F.FILTER_KEYS], ["categoryId", "brandId", "minPrice", "maxPrice", "stockStatus"]);
});

test("[EXECUTED] buildFilterUrl replaces filters, resets page, keeps search/sortBy/limit and unrelated params", () => {
  const cur = `search=phone&sortBy=price_asc&limit=24&page=3&categoryId=${U1}&minPrice=5`;
  assert.equal(F.buildFilterUrl("/products", cur, { brandId: U2 }), `/products?search=phone&sortBy=price_asc&limit=24&brandId=${U2}`);
  assert.equal(F.buildFilterUrl("/products", cur, {}), "/products?search=phone&sortBy=price_asc&limit=24");
  assert.equal(F.buildFilterUrl("/products", "", {}), "/products");
  assert.equal(F.buildFilterUrl("/products", new URLSearchParams("page=2"), { minPrice: " 007 " }), "/products?minPrice=7");
});

test("[EXECUTED] validateFilters", () => {
  assert.deepEqual(F.validateFilters({}), {});
  assert.deepEqual(F.validateFilters({ minPrice: "1", maxPrice: "1" }), {});
  assert.match(F.validateFilters({ minPrice: "5", maxPrice: "1" }).maxPrice, /at least the minimum/);
  assert.match(F.validateFilters({ minPrice: "1.5" }).minPrice, /whole number/);
  assert.match(F.validateFilters({ maxPrice: "-3" }).maxPrice, /whole number/);
});

test("[EXECUTED] withoutFilter / sameFilters / flattenCategories / priceLabel", () => {
  const f = { categoryId: U1, minPrice: "1", maxPrice: "9", stockStatus: "in_stock" };
  assert.deepEqual(F.withoutFilter(f, "price"), { categoryId: U1, stockStatus: "in_stock" });
  assert.deepEqual(F.withoutFilter(f, "categoryId"), { minPrice: "1", maxPrice: "9", stockStatus: "in_stock" });
  assert.equal(F.sameFilters({ minPrice: "1" }, { minPrice: "1" }), true);
  assert.equal(F.sameFilters({ minPrice: "1" }, {}), false);
  const tree = [{ id: "a", name: "A", children: [{ id: "b", name: "B", children: [{ id: "c", name: "C" }] }] }, { id: "a", name: "dup" }];
  assert.deepEqual(F.flattenCategories(tree).map((o) => o.label), ["A", "– B", "– – C"]);
  assert.deepEqual(F.flattenCategories(null), []);
  assert.equal(F.priceLabel({ minPrice: "1", maxPrice: "9" }), "Price 1 – 9");
  assert.equal(F.priceLabel({}), null);
});

// ---------------------------------------------------------------------------------------------- [SOURCE-LEVEL]
test("[SOURCE-LEVEL] /products page forwards ONLY sanitised filters to the existing products API, in one request, and flags failures", () => {
  const page = src("src/app/(pages)/products/page.tsx");
  assert.match(page, /parseFilters\(await searchParams\)/);
  assert.match(page, /\.\.\.toApiParams\(filters\)/);
  assert.equal((page.match(/getProductsWithMeta\(/g) ?? []).length, 1, "one products call");
  assert.match(page, /\.catch\(\(\) => null\)/);
  assert.match(page, /loadError/);
  assert.match(page, /filterKeys: \[\.\.\.FILTER_KEYS\]/, "filtered URLs are noindex");
  assert.match(page, /getPublicBrands\(\{ page: 1, limit: 60 \}\)/, "brand list uses the existing public brands endpoint (max 60)");
});

test("[SOURCE-LEVEL] filter UI is opt-in: only the products page passes `filters`; other listing pages are untouched", () => {
  for (const p of ["src/app/(pages)/categories/page.tsx", "src/app/(pages)/categories/[slug]/page.tsx", "src/app/(pages)/brands/[slug]/page.tsx", "src/app/(pages)/shops/[slug]/page.tsx", "src/app/(pages)/campaign/page.tsx", "src/app/(pages)/flash-sale/page.tsx"]) {
    assert.doesNotMatch(src(p), /filters=\{|loadError=/, p);
  }
  assert.match(src("src/app/(pages)/products/page.tsx"), /filters=\{\{/);
  const comp = src("src/app/(pages)/categories/_components/index.tsx");
  assert.match(comp, /\{filters && <MobileFilterDrawer/);
  assert.match(comp, /filters \? "hidden md:block" : ""/);
});

test("[SOURCE-LEVEL] filter keys are exactly the params the backend DTO already declares (checked when the backend tree is next to the frontend)", async () => {
  const code = src("src/lib/productFilters.ts").replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(code, /attribute|colou?r|\bsize\b|rating/i, "no filter the products API cannot answer");
  const { existsSync } = await import("node:fs");
  const dtoUrl = new URL("../../../be/src/modules/products/dto/query-products.dto.ts", import.meta.url);
  if (!existsSync(dtoUrl)) return; // frontend ZIP alone: nothing to compare against
  const dto = readFileSync(dtoUrl, "utf8");
  for (const k of F.FILTER_KEYS) assert.match(dto, new RegExp(`\\b${k}\\?:`), `${k} is declared by QueryProductsDto`);
  assert.match(dto, /stockStatus\?: 'in_stock' \| 'out_of_stock' \| 'low_stock'/);
});
