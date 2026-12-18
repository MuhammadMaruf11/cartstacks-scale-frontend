// Mini Phase 08 - REAL-BROWSER tests (headless Chromium via Playwright) of the All Products filter UI.
//   Run: node --test tests/mp08/filters.browser.test.mjs
// What runs for real: the project's ProductComp (categories/_components), ProductFilters.tsx, lib/productFilters.ts and
// useBodyScrollLock, bundled with esbuild and styled with Tailwind compiled from the project's own classes + theme tokens.
// Stand-ins (see browser/entry.jsx): next/navigation + next/link (history router, push inside a React transition), antd <Select>
// (native select), ProductCard, and the server page (same parse -> params -> props steps) over an in-memory fake products API.
// NOT covered: real Next.js SSR/routing, the real antd Select, the real backend/database, real devices / Safari / Firefox.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { have, build, resolveTool } from "./browser/build.mjs";
import { products, CAT, BRAND, parentOf } from "./browser/fixture.mjs";

const AVAILABLE = have();
const skip = AVAILABLE ? false : "esbuild / react / tailwindcss / playwright not installed in this environment";
let browser, bundle;
const MOBILE = { width: 390, height: 844 };
const SM = { width: 640, height: 800 };
const DESKTOP = { width: 1280, height: 900 };

before(async () => {
  if (!AVAILABLE) return;
  const pw = await import(pathToFileURL(resolveTool("playwright")).href);
  const { chromium } = pw.chromium ? pw : pw.default;
  bundle = await build();
  browser = await chromium.launch();
});
after(async () => browser?.close());

async function open(viewport, query = "", cfg = {}) {
  const ctx = await browser.newContext({ viewport });
  await ctx.route("http://app.test/**", (route) => {
    const u = new URL(route.request().url());
    if (u.pathname === "/app.js") return route.fulfill({ contentType: "text/javascript", body: bundle.js });
    return route.fulfill({ contentType: "text/html", body: bundle.html });
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.addInitScript((c) => { window.__cfg = c; }, cfg);
  await page.goto(`http://app.test/products${query}`);
  await page.getByTestId("product-results").waitFor();
  page.__errors = errors;
  page.__ctx = ctx;
  return page;
}
const sp = (page) => new URL(page.url()).searchParams;
const requests = (page) => page.evaluate(() => window.__requests);
const cards = (page) => page.getByTestId("product-card");
const settle = (page) => page.waitForFunction(() => document.querySelector('[data-testid="product-results"]')?.getAttribute("aria-busy") === "false");
const drawer = (page) => page.getByTestId("filter-drawer");
const openDrawer = async (page) => { await page.getByTestId("mobile-filter-button").click(); await drawer(page).waitFor({ state: "visible" }); await page.waitForTimeout(400); };
const ids = async (page) => (await cards(page).evaluateAll((els) => els.map((e) => e.dataset.id)));
const D = (page) => drawer(page); // scope helper
// Pagination links are plain <Link>s (not tracked by ProductComp's isPending), so poll until the list shows the expected ids.
async function expectIds(page, want, msg) {
  await page.waitForFunction((w) => JSON.stringify([...document.querySelectorAll('[data-testid="product-card"]')].map((e) => e.dataset.id)) === JSON.stringify(w), want, { timeout: 5000 }).catch(() => {});
  assert.deepEqual(await ids(page), want, msg);
}
async function apply(page) {
  const before = (await requests(page)).length;
  await D(page).getByRole("button", { name: "Apply" }).click();
  await page.waitForFunction((n) => window.__requests.length > n, before);
  await settle(page);
}

// independent expectation (written separately from the fake API in entry.jsx)
const expected = (f, { sort = "newest", search } = {}) => {
  let l = products.filter(
    (p) =>
      (!f.cat || p.categoryId === f.cat || parentOf[p.categoryId] === f.cat) &&
      (!f.brand || p.brandId === f.brand) &&
      (f.min === undefined || p.price >= f.min) &&
      (f.max === undefined || p.price <= f.max) &&
      (!f.stock || (f.stock === "in" ? p.stock > 0 : p.stock <= 0)) &&
      (!search || p.name.toLowerCase().includes(search)),
  );
  const cmp = { newest: (a, b) => b.createdRank - a.createdRank, price_asc: (a, b) => a.price - b.price || b.createdRank - a.createdRank, price_desc: (a, b) => b.price - a.price || b.createdRank - a.createdRank }[sort];
  return l.sort(cmp).map((p) => p.id);
};

const T = { skip };

test("[BROWSER] fixture sanity: the independent expectation yields non-trivial, distinct result sets", T, () => {
  assert.ok(expected({ cat: CAT.phones }).length > 3);
  assert.ok(expected({ cat: CAT.electronics }).length > expected({ cat: CAT.phones }).length, "parent category includes sub-categories");
  assert.equal(expected({ cat: CAT.empty }).length, 0);
});

// ------------------------------------------------------------------------------------------------ mobile open / close
test("[BROWSER] mobile 390px: Filters button is shown, desktop panel + sidebar are not, drawer starts closed", T, async () => {
  const page = await open(MOBILE);
  try {
    assert.equal(await page.getByTestId("mobile-filter-button").isVisible(), true);
    assert.equal(await page.getByTestId("desktop-filters").isVisible(), false);
    assert.equal(await page.locator("aside").isVisible(), false, "stacked sidebar hidden on mobile when the drawer is available");
    assert.equal(await drawer(page).isVisible(), false);
    assert.equal(await page.getByTestId("mobile-filter-count").count(), 0, "no badge when nothing is applied");
    assert.deepEqual(page.__errors, []);
  } finally { await page.__ctx.close(); }
});

test("[BROWSER] button opens a bottom sheet with a transition; contains every supported filter and no unsupported one", T, async () => {
  const page = await open(MOBILE);
  try {
    await page.getByTestId("mobile-filter-button").click();
    await drawer(page).waitFor({ state: "visible" });
    // transition really is configured and still in flight right after the click
    const dur = await drawer(page).evaluate((e) => getComputedStyle(e).transitionDuration);
    assert.equal(dur, "0.3s");
    await page.waitForTimeout(450);
    const box = await drawer(page).boundingBox();
    assert.ok(Math.abs(box.y + box.height - MOBILE.height) < 2, "sheet anchored to the bottom");
    assert.ok(box.width >= MOBILE.width - 1, "full width on phones");
    assert.equal(await page.getByTestId("filter-drawer-root").getAttribute("data-open"), "true");
    const d = D(page);
    assert.equal(await d.getByRole("combobox", { name: "Category" }).isVisible(), true);
    assert.equal(await d.getByRole("combobox", { name: "Brand" }).isVisible(), true);
    assert.equal(await d.getByRole("textbox", { name: "Minimum price" }).isVisible(), true);
    assert.equal(await d.getByRole("textbox", { name: "Maximum price" }).isVisible(), true);
    for (const n of ["Any", "In stock", "Out of stock"]) assert.equal(await d.getByRole("radio", { name: n }).isVisible(), true, n);
    assert.equal(await d.getByRole("button", { name: "Apply" }).isVisible(), true);
    assert.equal(await d.getByRole("button", { name: "Clear all" }).isVisible(), true);
    // category options come from the category tree, with sub-categories indented
    const opts = await d.getByRole("combobox", { name: "Category" }).locator("option").allTextContents();
    assert.deepEqual(opts, ["All categories", "Electronics", "– Phones", "– Laptops", "Fashion", "– Shirts", "Empty Category"]);
    assert.doesNotMatch((await d.innerText()).toLowerCase(), /attribute|colou?r|size|rating/, "no filter the API/data cannot answer");
    assert.equal(await page.evaluate(() => document.body.style.overflow), "hidden", "page scroll locked while open");
  } finally { await page.__ctx.close(); }
});

test("[BROWSER] drawer closes via close button, backdrop and Escape; focus returns to the Filters button; scroll unlocks", T, async () => {
  const page = await open(MOBILE);
  try {
    for (const how of ["button", "backdrop", "escape"]) {
      await openDrawer(page);
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("data-testid")), "filter-close", "focus moves into the dialog");
      if (how === "button") await page.getByTestId("filter-close").click();
      if (how === "backdrop") await page.mouse.click(200, 60); // above the sheet
      if (how === "escape") await page.keyboard.press("Escape");
      await drawer(page).waitFor({ state: "hidden" });
      assert.equal(await page.getByTestId("filter-drawer-root").getAttribute("data-open"), "false", how);
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("data-testid")), "mobile-filter-button", `${how}: focus restored`);
      assert.equal(await page.evaluate(() => document.body.style.overflow), "", `${how}: scroll unlocked`);
    }
    assert.equal((await requests(page)).length, 1, "opening / closing never refetches");
  } finally { await page.__ctx.close(); }
});

test("[BROWSER] keyboard: Tab / Shift+Tab stay inside the open drawer; Enter on Apply works", T, async () => {
  const page = await open(MOBILE);
  try {
    await openDrawer(page);
    const inside = () => page.evaluate(() => !!document.activeElement?.closest('[data-testid="filter-drawer"]'));
    for (let i = 0; i < 14; i++) { await page.keyboard.press("Tab"); assert.equal(await inside(), true, `forward ${i}`); }
    for (let i = 0; i < 14; i++) { await page.keyboard.press("Shift+Tab"); assert.equal(await inside(), true, `back ${i}`); }
    // the drawer is inert (not reachable) while closed
    await page.keyboard.press("Escape");
    await drawer(page).waitFor({ state: "hidden" });
    assert.equal(await page.getByTestId("filter-drawer-root").evaluate((e) => e.inert), true);
    // keyboard-only apply: select via keyboard, tab to Apply, Enter
    await openDrawer(page);
    await D(page).getByRole("combobox", { name: "Category" }).selectOption(CAT.phones);
    await D(page).getByRole("button", { name: "Apply" }).focus();
    await page.keyboard.press("Enter");
    await settle(page);
    assert.equal(sp(page).get("categoryId"), CAT.phones);
  } finally { await page.__ctx.close(); }
});

// ------------------------------------------------------------------------------------------------ filtering
test("[BROWSER] category filter: Apply updates the list + URL, closes the drawer, shows count and chip; ONE request", T, async () => {
  const page = await open(MOBILE);
  try {
    await openDrawer(page);
    await D(page).getByRole("combobox", { name: "Category" }).selectOption(CAT.phones);
    assert.equal((await requests(page)).length, 1, "choosing a value in the draft does not fetch");
    await apply(page);
    await drawer(page).waitFor({ state: "hidden" });
    assert.equal(sp(page).get("categoryId"), CAT.phones);
    assert.equal(sp(page).get("page"), null);
    assert.deepEqual((await ids(page)), expected({ cat: CAT.phones }).slice(0, 12));
    assert.equal((await requests(page)).length, 2, "exactly one extra products request");
    assert.equal(await page.getByTestId("mobile-filter-count").innerText(), "1");
    assert.equal(await page.getByTestId("active-filter-chips").getByRole("button", { name: /Remove filter: Phones/ }).isVisible(), true);
    assert.deepEqual(page.__errors, []);
  } finally { await page.__ctx.close(); }
});

test("[BROWSER] parent category includes its sub-categories (backend behaviour, shown through the UI)", T, async () => {
  const page = await open(MOBILE);
  try {
    await openDrawer(page);
    await D(page).getByRole("combobox", { name: "Category" }).selectOption(CAT.electronics);
    await apply(page);
    assert.deepEqual(await ids(page), expected({ cat: CAT.electronics }).slice(0, 12));
  } finally { await page.__ctx.close(); }
});

test("[BROWSER] price, brand and availability filters each work alone", T, async () => {
  const cases = [
    { name: "price", set: async (d) => { await d.getByRole("textbox", { name: "Minimum price" }).fill("300"); await d.getByRole("textbox", { name: "Maximum price" }).fill("600"); }, f: { min: 300, max: 600 }, q: { minPrice: "300", maxPrice: "600" } },
    { name: "min only", set: async (d) => { await d.getByRole("textbox", { name: "Minimum price" }).fill("800"); }, f: { min: 800 }, q: { minPrice: "800" } },
    { name: "brand", set: async (d) => { await d.getByRole("combobox", { name: "Brand" }).selectOption(BRAND.globex); }, f: { brand: BRAND.globex }, q: { brandId: BRAND.globex } },
    { name: "in stock", set: async (d) => { await d.getByRole("radio", { name: "In stock" }).check(); }, f: { stock: "in" }, q: { stockStatus: "in_stock" } },
    { name: "out of stock", set: async (d) => { await d.getByRole("radio", { name: "Out of stock" }).check(); }, f: { stock: "out" }, q: { stockStatus: "out_of_stock" } },
  ];
  for (const c of cases) {
    const page = await open(MOBILE);
    try {
      await openDrawer(page);
      await c.set(D(page));
      await apply(page);
      for (const [k, v] of Object.entries(c.q)) assert.equal(sp(page).get(k), v, `${c.name}: ${k}`);
      assert.deepEqual(await ids(page), expected(c.f).slice(0, 12), c.name);
      assert.equal(await page.getByTestId("mobile-filter-count").innerText(), "1", `${c.name}: count`);
    } finally { await page.__ctx.close(); }
  }
});

test("[BROWSER] multiple filters together: category + brand + price + stock -> count 4, single request carries all of them", T, async () => {
  const page = await open(MOBILE);
  try {
    await openDrawer(page);
    const d = D(page);
    await d.getByRole("combobox", { name: "Category" }).selectOption(CAT.electronics);
    await d.getByRole("combobox", { name: "Brand" }).selectOption(BRAND.acme);
    await d.getByRole("textbox", { name: "Minimum price" }).fill("100");
    await d.getByRole("textbox", { name: "Maximum price" }).fill("900");
    await d.getByRole("radio", { name: "In stock" }).check();
    assert.match(await d.getByRole("heading", { name: /Filters/ }).innerText(), /^Filters$/, "heading shows applied count only (none yet)");
    await apply(page);
    const exp = expected({ cat: CAT.electronics, brand: BRAND.acme, min: 100, max: 900, stock: "in" });
    assert.ok(exp.length > 0, "fixture gives a non-empty combined result");
    assert.deepEqual(await ids(page), exp.slice(0, 12));
    assert.equal(await page.getByTestId("mobile-filter-count").innerText(), "4");
    const reqs = await requests(page);
    assert.equal(reqs.length, 2);
    assert.deepEqual(reqs[1], { page: 1, limit: 12, sortBy: "newest", categoryId: CAT.electronics, brandId: BRAND.acme, minPrice: "100", maxPrice: "900", stockStatus: "in_stock" });
    await page.getByTestId("mobile-filter-button").click();
    await drawer(page).waitFor({ state: "visible" });
    assert.equal(await D(page).getByRole("heading", { name: "Filters (4)" }).isVisible(), true);
  } finally { await page.__ctx.close(); }
});

// ------------------------------------------------------------------------------------------------ persistence / reset
test("[BROWSER] state persists: unapplied edits survive close/reopen; applied filters survive reload and prefill the drawer", T, async () => {
  const page = await open(MOBILE);
  try {
    await openDrawer(page);
    await D(page).getByRole("combobox", { name: "Category" }).selectOption(CAT.laptops);
    await D(page).getByRole("textbox", { name: "Minimum price" }).fill("250");
    await page.getByTestId("filter-close").click();
    await drawer(page).waitFor({ state: "hidden" });
    assert.equal((await requests(page)).length, 1, "closing without Apply changes nothing");
    assert.equal(sp(page).get("categoryId"), null);
    await openDrawer(page);
    assert.equal(await D(page).getByRole("combobox", { name: "Category" }).inputValue(), CAT.laptops);
    assert.equal(await D(page).getByRole("textbox", { name: "Minimum price" }).inputValue(), "250");
    await apply(page);
    // full reload = what a shared link / refresh does
    await page.reload();
    await page.getByTestId("product-results").waitFor();
    assert.equal(await page.getByTestId("mobile-filter-count").innerText(), "2");
    await openDrawer(page);
    assert.equal(await D(page).getByRole("combobox", { name: "Category" }).inputValue(), CAT.laptops);
    assert.equal(await D(page).getByRole("textbox", { name: "Minimum price" }).inputValue(), "250");
    assert.deepEqual(await ids(page), expected({ cat: CAT.laptops, min: 250 }).slice(0, 12));
  } finally { await page.__ctx.close(); }
});

test("[BROWSER] Clear all resets draft + URL + list + badge, closes the drawer, keeps search and sort", T, async () => {
  const page = await open(MOBILE, `?search=model&sortBy=price_asc&categoryId=${CAT.phones}&stockStatus=in_stock&minPrice=200`);
  try {
    assert.equal(await page.getByTestId("mobile-filter-count").innerText(), "3");
    await openDrawer(page);
    await D(page).getByRole("button", { name: "Clear all" }).click();
    await settle(page);
    await drawer(page).waitFor({ state: "hidden" });
    for (const k of ["categoryId", "stockStatus", "minPrice", "maxPrice", "brandId", "page"]) assert.equal(sp(page).get(k), null, k);
    assert.equal(sp(page).get("search"), "model");
    assert.equal(sp(page).get("sortBy"), "price_asc");
    assert.deepEqual(await ids(page), expected({}, { sort: "price_asc", search: "model" }).slice(0, 12));
    assert.equal(await page.getByTestId("mobile-filter-count").count(), 0);
    await openDrawer(page);
    assert.equal(await D(page).getByRole("combobox", { name: "Category" }).inputValue(), "");
    assert.equal(await D(page).getByRole("textbox", { name: "Minimum price" }).inputValue(), "");
    assert.equal(await D(page).getByRole("radio", { name: "Any" }).isChecked(), true);
  } finally { await page.__ctx.close(); }
});

test("[BROWSER] chips remove a single filter (price chip clears both ends) and keep the others", T, async () => {
  const page = await open(MOBILE, `?categoryId=${CAT.phones}&minPrice=200&maxPrice=700&stockStatus=in_stock`);
  try {
    assert.equal(await page.getByTestId("mobile-filter-count").innerText(), "3");
    await page.getByRole("button", { name: /Remove filter: Price 200/ }).click();
    await settle(page);
    assert.equal(sp(page).get("minPrice"), null);
    assert.equal(sp(page).get("maxPrice"), null);
    assert.equal(sp(page).get("categoryId"), CAT.phones);
    assert.equal(sp(page).get("stockStatus"), "in_stock");
    assert.deepEqual(await ids(page), expected({ cat: CAT.phones, stock: "in" }).slice(0, 12));
    assert.equal(await page.getByTestId("mobile-filter-count").innerText(), "2");
  } finally { await page.__ctx.close(); }
});

// ------------------------------------------------------------------------------------------------ search / sort / pagination
test("[BROWSER] filters + search + sort + pagination together", T, async () => {
  const page = await open(MOBILE, "?search=model&sortBy=price_desc&limit=12");
  try {
    await openDrawer(page);
    await D(page).getByRole("radio", { name: "In stock" }).check();
    await D(page).getByRole("textbox", { name: "Minimum price" }).fill("150");
    await apply(page);
    assert.equal(sp(page).get("search"), "model");
    assert.equal(sp(page).get("sortBy"), "price_desc");
    const all = expected({ min: 150, stock: "in" }, { sort: "price_desc", search: "model" });
    assert.ok(all.length > 12, "fixture spans several pages");
    assert.deepEqual(await ids(page), all.slice(0, 12));
    // page 2 keeps filters
    await page.getByRole("navigation", { name: "Pagination" }).getByRole("link", { name: "2", exact: true }).click();
    await settle(page);
    assert.equal(sp(page).get("page"), "2");
    assert.equal(sp(page).get("stockStatus"), "in_stock");
    assert.equal(sp(page).get("minPrice"), "150");
    await expectIds(page, all.slice(12, 24), "page 2");
    // applying a different filter from page 2 resets to page 1
    await openDrawer(page);
    await D(page).getByRole("textbox", { name: "Minimum price" }).fill("400");
    await apply(page);
    assert.equal(sp(page).get("page"), null);
    assert.deepEqual(await ids(page), expected({ min: 400, stock: "in" }, { sort: "price_desc", search: "model" }).slice(0, 12));
    // changing sort keeps every filter and search
    await page.getByLabel("Sort products").selectOption("price_asc");
    await settle(page);
    assert.equal(sp(page).get("sortBy"), "price_asc");
    assert.equal(sp(page).get("minPrice"), "400");
    assert.equal(sp(page).get("stockStatus"), "in_stock");
    assert.equal(sp(page).get("search"), "model");
    assert.deepEqual(await ids(page), expected({ min: 400, stock: "in" }, { sort: "price_asc", search: "model" }).slice(0, 12));
    // changing page size keeps filters
    await page.getByLabel("Products per page").selectOption("24");
    await settle(page);
    assert.equal(sp(page).get("limit"), "24");
    assert.equal(sp(page).get("stockStatus"), "in_stock");
    assert.deepEqual(page.__errors, []);
  } finally { await page.__ctx.close(); }
});

// ------------------------------------------------------------------------------------------------ states
test("[BROWSER] validation: min > max and decimals show inline errors, keep the drawer open and send NO request", T, async () => {
  const page = await open(MOBILE);
  try {
    await openDrawer(page);
    const d = D(page);
    await d.getByRole("textbox", { name: "Minimum price" }).fill("500");
    await d.getByRole("textbox", { name: "Maximum price" }).fill("100");
    await d.getByRole("button", { name: "Apply" }).click();
    assert.match(await d.getByRole("alert").innerText(), /Maximum must be at least the minimum/);
    assert.equal(await drawer(page).isVisible(), true);
    await d.getByRole("textbox", { name: "Maximum price" }).fill("12.5");
    assert.match(await d.getByRole("alert").innerText(), /whole number/);
    assert.equal((await requests(page)).length, 1);
    await d.getByRole("textbox", { name: "Maximum price" }).fill("900");
    await apply(page);
    assert.equal(sp(page).get("maxPrice"), "900");
  } finally { await page.__ctx.close(); }
});

test("[BROWSER] loading state: list is busy with an 'Updating products…' status while the request is in flight", T, async () => {
  const page = await open(MOBILE, "", {});
  try {
    await page.evaluate(() => { window.__cfg.delay = 2000; });
    await openDrawer(page);
    await D(page).getByRole("combobox", { name: "Category" }).selectOption(CAT.shirts);
    await D(page).getByRole("button", { name: "Apply" }).click();
    assert.equal(await page.getByTestId("filter-drawer-root").getAttribute("data-open"), "false", "drawer closes immediately on Apply");
    assert.equal(await page.getByTestId("product-results").getAttribute("aria-busy"), "true");
    assert.equal(await page.getByTestId("products-loading").isVisible(), true);
    assert.equal(await cards(page).count(), 12, "previous results stay visible (dimmed) instead of flashing empty");
    await settle(page);
    assert.equal(await page.getByTestId("products-loading").count(), 0);
    assert.deepEqual(await ids(page), expected({ cat: CAT.shirts }).slice(0, 12));
  } finally { await page.__ctx.close(); }
});

test("[BROWSER] empty result: clear message + Clear all filters button restores the list", T, async () => {
  const page = await open(MOBILE);
  try {
    await openDrawer(page);
    await D(page).getByRole("combobox", { name: "Category" }).selectOption(CAT.empty);
    await apply(page);
    assert.equal(await cards(page).count(), 0);
    assert.match(await page.getByTestId("products-empty").innerText(), /No products match your filters/);
    await page.getByTestId("products-empty").getByRole("button", { name: "Clear all filters" }).click();
    await settle(page);
    assert.equal(sp(page).get("categoryId"), null);
    assert.equal(await cards(page).count(), 12);
  } finally { await page.__ctx.close(); }
});

test("[BROWSER] empty with no filters keeps the original message", T, async () => {
  const page = await open(MOBILE, "?search=zzzz-nothing");
  try {
    assert.match(await page.getByTestId("products-empty").innerText(), /No products found in this category yet\./);
    assert.equal(await page.getByRole("button", { name: "Clear all filters" }).count(), 0);
  } finally { await page.__ctx.close(); }
});

test("[BROWSER] API error: error state (role=alert) with retry, distinct from empty; filters stay selected; retry recovers", T, async () => {
  const page = await open(MOBILE);
  try {
    await page.evaluate(() => { window.__cfg.failProducts = true; });
    await openDrawer(page);
    await D(page).getByRole("combobox", { name: "Category" }).selectOption(CAT.phones);
    await apply(page);
    assert.match(await page.getByRole("alert").innerText(), /couldn't load products/);
    assert.equal(await page.getByTestId("products-empty").count(), 0);
    assert.equal(await page.getByTestId("mobile-filter-count").innerText(), "1", "filters preserved through the error");
    await page.evaluate(() => { window.__cfg.failProducts = false; });
    await page.getByRole("link", { name: "Try again" }).click();
    await page.getByRole("alert").waitFor({ state: "detached" });
    await settle(page);
    assert.deepEqual(await ids(page), expected({ cat: CAT.phones }).slice(0, 12));
  } finally { await page.__ctx.close(); }
});

test("[BROWSER] brand list failure: notice in the drawer, other filters still usable", T, async () => {
  const page = await open(MOBILE, "", { failBrands: true });
  try {
    await openDrawer(page);
    assert.match(await D(page).getByRole("status").innerText(), /Brands couldn't be loaded/);
    await D(page).getByRole("radio", { name: "In stock" }).check();
    await apply(page);
    assert.deepEqual(await ids(page), expected({ stock: "in" }).slice(0, 12));
  } finally { await page.__ctx.close(); }
});

test("[BROWSER] malformed filter params in the URL are ignored (never forwarded to the API)", T, async () => {
  const page = await open(MOBILE, "?categoryId=not-a-uuid&minPrice=12.5&maxPrice=-4&stockStatus=low_stock&brandId=x");
  try {
    assert.deepEqual((await requests(page))[0], { page: 1, limit: 12, sortBy: "newest" });
    assert.equal(await page.getByTestId("mobile-filter-count").count(), 0);
  } finally { await page.__ctx.close(); }
});

// ------------------------------------------------------------------------------------------------ responsive / desktop
test("[BROWSER] 640px (sm): the drawer is a right-hand side drawer 384px wide, inside the viewport", T, async () => {
  const page = await open(SM);
  try {
    await openDrawer(page);
    const box = await drawer(page).boundingBox();
    assert.equal(Math.round(box.width), 384);
    assert.equal(Math.round(box.x + box.width), SM.width);
    assert.equal(Math.round(box.height), SM.height);
  } finally { await page.__ctx.close(); }
});

test("[BROWSER] 320x568 small phone: no horizontal overflow, Apply/Clear reachable inside the viewport, form scrolls", T, async () => {
  const page = await open({ width: 320, height: 568 });
  try {
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, "page has no horizontal scroll");
    await openDrawer(page);
    const box = await drawer(page).boundingBox();
    assert.ok(box.y >= 0 && box.y + box.height <= 568 + 1 && box.x >= 0 && box.x + box.width <= 320 + 1);
    const apply = await D(page).getByRole("button", { name: "Apply" }).boundingBox();
    assert.ok(apply.y + apply.height <= 568 + 1 && apply.y >= 0, "Apply is on screen without scrolling");
    assert.ok(apply.height >= 40, "touch-sized");
    const scroll = await drawer(page).locator("div.overflow-y-auto").evaluate((e) => getComputedStyle(e).overflowY);
    assert.equal(scroll, "auto");
  } finally { await page.__ctx.close(); }
});

test("[BROWSER] desktop 1280px: no Filters button / drawer; sidebar keeps the category links and adds the same filters; Apply works", T, async () => {
  const page = await open(DESKTOP);
  try {
    assert.equal(await page.getByTestId("mobile-filter-button").isVisible(), false);
    assert.equal(await page.getByTestId("desktop-filters").isVisible(), true);
    assert.equal(await page.locator("aside").getByText("By Category").isVisible(), true, "existing category links preserved");
    assert.equal(await page.locator("aside").getByRole("link", { name: "Electronics" }).isVisible(), true);
    const p = page.getByTestId("desktop-filters");
    await p.getByRole("combobox", { name: "Brand" }).selectOption(BRAND.initech);
    await p.getByRole("radio", { name: "In stock" }).check();
    await p.getByRole("button", { name: "Apply" }).click();
    await settle(page);
    assert.deepEqual(await ids(page), expected({ brand: BRAND.initech, stock: "in" }).slice(0, 12));
    assert.equal(await page.getByTestId("desktop-filter-count").innerText(), "2");
    await p.getByRole("button", { name: "Clear all" }).click();
    await settle(page);
    assert.equal(sp(page).get("brandId"), null);
    assert.equal(await cards(page).count(), 12);
  } finally { await page.__ctx.close(); }
});

test("[BROWSER] resizing across the md breakpoint switches between drawer trigger and sidebar panel", T, async () => {
  const page = await open(DESKTOP);
  try {
    await page.setViewportSize(MOBILE);
    assert.equal(await page.getByTestId("mobile-filter-button").isVisible(), true);
    assert.equal(await page.getByTestId("desktop-filters").isVisible(), false);
    await page.setViewportSize(DESKTOP);
    assert.equal(await page.getByTestId("mobile-filter-button").isVisible(), false);
    assert.equal(await page.getByTestId("desktop-filters").isVisible(), true);
  } finally { await page.__ctx.close(); }
});
