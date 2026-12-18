// Mini Phase 06 - product card purchase routing. Run: node --test tests/mp06/product-card-purchase.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderHook, resetEnv } from "./harness.mjs";

const P = await import("../../src/lib/productPurchase.ts");
const VS = await import("../../src/lib/variantSelection.ts");
const { useCartStore, getCartItemKey } = await import("../../src/store/cart.store.ts");
const { useProductCardPurchase } = await import("../../src/hooks/useProductCardPurchase.ts");
const src = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

// ---------------------------------------------------------------------------------------------------------------- fixtures
const opt = (id, label, hex) => ({ id, label, colorHex: hex ?? null });
const av = (attr, o) => ({ attributeId: attr, optionId: o.id, option: o, attribute: { id: attr, name: attr === "color" ? "Color" : "Size", sortOrder: attr === "color" ? 0 : 1 } });
const BLACK = opt("c-black", "Black"), WHITE = opt("c-white", "White"), M = opt("s-m", "M"), L = opt("s-l", "L");
const V = (id, opts, qty, price = 1000, extra = {}) => ({
  id, sku: `SKU-${id}`, price, salePrice: null, effectivePrice: price, image: null, weight: 0.5,
  attributeValues: opts.map(([a, o]) => av(a, o)), inventory: { quantity: qty }, ...extra,
});
// Black/M (5), Black/L (0 = out of stock), White/M (3) - there is NO White/L
const MULTI = [V("v-bm", [["color", BLACK], ["size", M]], 5), V("v-bl", [["color", BLACK], ["size", L]], 0), V("v-wm", [["color", WHITE], ["size", M]], 3, 1200)];
const product = (variations, extra = {}) => ({ id: "p1", name: "Tee", sku: "TEE", thumbnail: "/t.png", gallery: [], variations, ...extra });
const SIMPLE = V("v-simple", [], 4, 750);            // simple product: one variation, no attributes
const SINGLE_OPT = V("v-one", [["color", BLACK]], 2); // one variation that does carry an attribute

const freshCart = () => useCartStore.setState({ items: [] });

// ---------------------------------------------------------------------------------------------------------------- the routing rule
test("2+ variations -> Quick View; exactly 1 -> direct add; none -> unavailable", () => {
  assert.equal(P.decidePurchase(MULTI).kind, "quick-view");
  assert.equal(P.decidePurchase([MULTI[0], MULTI[1]]).kind, "quick-view", "two variations is enough to need a choice");
  assert.deepEqual(P.decidePurchase([SIMPLE]), { kind: "direct-add", variation: SIMPLE });
  assert.equal(P.decidePurchase([SINGLE_OPT]).kind, "direct-add", "a single option has nothing to choose");
  for (const none of [[], null, undefined, "x", [null], [{}], [{ id: "" }]]) assert.equal(P.decidePurchase(none).kind, "unavailable", JSON.stringify(none));
  assert.equal(P.decidePurchase([V("z", [], 0)]).kind, "out-of-stock", "a single out-of-stock variation is neither added nor sent to Quick View");
  assert.equal(P.decidePurchase([V("z", [], undefined)]).kind, "out-of-stock", "no inventory row = no stock");
});

test("card state from the list data: label, disabled, and whether Quick View opens without a request", () => {
  assert.deepEqual(P.cardPurchaseState({ variationCount: 3, inStock: true }), { label: "Select Options", disabled: false, opensQuickView: true });
  assert.deepEqual(P.cardPurchaseState({ variationCount: 1, inStock: true }), { label: "Add to Cart", disabled: false, opensQuickView: false });
  assert.deepEqual(P.cardPurchaseState({}), { label: "Add to Cart", disabled: false, opensQuickView: false }, "unknown count: decided by the server answer on click");
  assert.equal(P.cardPurchaseState({ variationCount: 0 }).label, "Unavailable");
  assert.equal(P.cardPurchaseState({ variationCount: 0 }).disabled, true);
  assert.deepEqual(P.cardPurchaseState({ variationCount: 1, inStock: false }), { label: "Out of Stock", disabled: true, opensQuickView: false });
  assert.equal(P.cardPurchaseState({ variationCount: 4, inStock: false }).disabled, true, "nothing purchasable at all -> no point opening Quick View");
  assert.equal(P.cardPurchaseState({ variationCount: 3, inStock: true }, false).disabled, true, "no product id");
});

// ---------------------------------------------------------------------------------------------------------------- stock / quantity validation
test("availability checks: out of stock, quantity above stock, invalid quantity, missing variation", () => {
  assert.deepEqual(P.checkAddable(MULTI[0], 1), { ok: true });
  assert.deepEqual(P.checkAddable(MULTI[0], 5), { ok: true }, "exactly the stock is fine");
  assert.equal(P.checkAddable(MULTI[0], 6).ok, false);
  assert.match(P.checkAddable(MULTI[0], 6).message, /not available right now/);
  assert.match(P.checkAddable(MULTI[1], 1).message, /out of stock/);
  for (const q of [0, -1, 1.5, NaN]) assert.equal(P.checkAddable(MULTI[0], q).ok, false, String(q));
  assert.match(P.checkAddable(undefined, 1).message, /combination/);
});

// ---------------------------------------------------------------------------------------------------------------- cart line + real cart store
test("the cart line carries the real variation id, price, sku, stock snapshot and a readable variant label", () => {
  const item = P.buildCartItem(product([SINGLE_OPT]), SINGLE_OPT, "Black");
  assert.deepEqual(item, { sku: "SKU-v-one", productId: "p1", productVariationId: "v-one", name: "Tee", price: 1000, image: "/t.png", variant: "Black", weight: 0.5, availableStock: 2 });
  const sale = P.buildCartItem(product([]), { ...SIMPLE, sku: undefined, effectivePrice: undefined, salePrice: 600, image: "/v.png" }, "Default");
  assert.equal(sale.price, 600, "salePrice when no effectivePrice");
  assert.equal(sale.sku, "TEE", "falls back to the product sku, like Quick View / the details page");
  assert.equal(sale.image, "/v.png");
  assert.equal(P.buildCartItem(product([]), { ...SIMPLE, effectivePrice: 480, salePrice: 600 }, "Default").price, 480, "effectivePrice (campaign / flash sale) wins");
});

test("direct add puts the right variation + quantity in the REAL cart store; adding again merges (no duplicate line)", () => {
  freshCart();
  const add = useCartStore.getState().addItem;
  const r1 = P.addVariationToCart(add, product([SIMPLE]), SIMPLE, 1);
  assert.equal(r1.status, "added");
  let items = useCartStore.getState().items;
  assert.equal(items.length, 1);
  assert.equal(items[0].productVariationId, "v-simple");
  assert.equal(items[0].quantity, 1);
  assert.equal(items[0].variant, "Default", "a simple product shows as Default");
  assert.equal(items[0].availableStock, 4);
  const r2 = P.addVariationToCart(useCartStore.getState().addItem, product([SIMPLE]), SIMPLE, 1);
  assert.equal(r2.status, "added");
  items = useCartStore.getState().items;
  assert.equal(items.length, 1, "same variation = same line");
  assert.equal(items[0].quantity, 2);
  assert.equal(getCartItemKey(items[0]), "v-simple");
});

test("different variations of one product are separate lines, each with its own id / label / price", () => {
  freshCart();
  const p = product(MULTI);
  P.addVariationToCart(useCartStore.getState().addItem, p, MULTI[0], 2);
  P.addVariationToCart(useCartStore.getState().addItem, p, MULTI[2], 1);
  const items = useCartStore.getState().items;
  assert.deepEqual(items.map((i) => [i.productVariationId, i.variant, i.quantity, i.price]), [["v-bm", "Black / M", 2, 1000], ["v-wm", "White / M", 1, 1200]]);
  assert.equal(items.length, 2);
});

test("stock limits: capped at stock, refused when already at the maximum, never added when out of stock", () => {
  freshCart();
  const p = product([SIMPLE]); // stock 4
  const add = () => useCartStore.getState().addItem;
  assert.equal(P.addVariationToCart(add(), p, SIMPLE, 3).status, "added");
  const capped = P.addVariationToCart(add(), p, SIMPLE, 3);          // only 1 more fits
  assert.equal(capped.status, "capped");
  assert.equal(capped.addedQuantity, 1);
  assert.equal(useCartStore.getState().items[0].quantity, 4);
  const maxed = P.addVariationToCart(add(), p, SIMPLE, 1);
  assert.equal(maxed.status, "maxed");
  assert.equal(useCartStore.getState().items[0].quantity, 4, "unchanged");
  freshCart();
  const oos = P.addVariationToCart(add(), product(MULTI), MULTI[1], 1); // Black/L has 0
  assert.equal(oos.status, "rejected");
  assert.match(oos.message, /out of stock/);
  assert.equal(useCartStore.getState().items.length, 0, "nothing was added");
  const over = P.addVariationToCart(add(), product(MULTI), MULTI[2], 4); // White/M has 3
  assert.equal(over.status, "rejected");
  assert.equal(useCartStore.getState().items.length, 0);
});

// ---------------------------------------------------------------------------------------------------------------- Quick View: required selection + invalid combinations (real useVariantSelection)
test("Quick View: nothing is purchasable until EVERY option is chosen; invalid combinations resolve to no variation", () => {
  const r = renderHook(() => VS.useVariantSelection(MULTI));
  assert.deepEqual(r.current.axes.map((a) => a.name), ["Color", "Size"]);
  assert.equal(r.current.selected, undefined, "nothing chosen yet");
  assert.equal(r.current.missingAxes.length, 2);
  r.current.select("color", "c-black");
  assert.equal(r.current.selected, undefined, "size still missing -> still not addable");
  assert.deepEqual(r.current.missingAxes.map((a) => a.name), ["Size"]);
  r.current.select("size", "s-m");
  assert.equal(r.current.selected.id, "v-bm");
  assert.equal(r.current.missingAxes.length, 0);
  // an INVALID combination: White exists, L exists, but there is no White/L
  r.current.select("color", "c-white");
  r.current.select("size", "s-l");
  assert.equal(r.current.missingAxes.length, 0, "all axes chosen...");
  assert.equal(r.current.selected, undefined, "...but no such variation: nothing can be added");
});

test("Quick View: unavailable / out-of-stock values are flagged by isAvailable given the other choices", () => {
  const r = renderHook(() => VS.useVariantSelection(MULTI));
  r.current.select("color", "c-black");
  assert.equal(r.current.isAvailable("size", "s-m"), true);
  assert.equal(r.current.isAvailable("size", "s-l"), false, "Black/L exists but has no stock");
  r.current.select("color", "c-white");
  assert.equal(r.current.isAvailable("size", "s-l"), false, "White/L does not exist");
  assert.equal(r.current.isAvailable("size", "s-m"), true);
});

test("Quick View: the selected variation is what gets added (id, label, quantity) via the shared helper", () => {
  freshCart();
  const r = renderHook(() => VS.useVariantSelection(MULTI));
  r.current.select("color", "c-white");
  r.current.select("size", "s-m");
  const sel = r.current.selected;
  const label = VS.variantLabel(sel, r.current.axes);
  assert.equal(label, "White / M");
  const res = P.addVariationToCart(useCartStore.getState().addItem, product(MULTI), sel, 2, label);
  assert.equal(res.status, "added");
  const [line] = useCartStore.getState().items;
  assert.deepEqual([line.productVariationId, line.variant, line.quantity, line.price, line.availableStock], ["v-wm", "White / M", 2, 1200, 3]);
});

// ---------------------------------------------------------------------------------------------------------------- the real card hook, end to end
async function press(card) { await card.current.onPurchase(); }

test("CARD multi-variation (list says 3): opens Quick View immediately, no request, nothing added", async () => {
  freshCart(); resetEnv({ product: product(MULTI) });
  const c = renderHook(() => useProductCardPurchase({ id: "p1", variationCount: 3, inStock: true }));
  assert.equal(c.current.label, "Select Options");
  await press(c);
  assert.equal(c.current.quickViewOpen, true);
  assert.equal(globalThis.__fetches.length, 0, "Quick View fetches for itself");
  assert.equal(useCartStore.getState().items.length, 0);
  c.current.closeQuickView();
  assert.equal(c.current.quickViewOpen, false);
});

test("CARD single variation (list says 1): adds the live variation directly, quantity 1, no Quick View", async () => {
  freshCart(); resetEnv({ product: product([SINGLE_OPT]) });
  const c = renderHook(() => useProductCardPurchase({ id: "p1", variationCount: 1, inStock: true }));
  assert.equal(c.current.label, "Add to Cart");
  await press(c);
  assert.equal(c.current.quickViewOpen, false);
  const items = useCartStore.getState().items;
  assert.deepEqual(items.map((i) => [i.productVariationId, i.quantity, i.variant, i.price]), [["v-one", 1, "Black", 1000]]);
  assert.equal(globalThis.__toasts.at(-1).type, "success");
  assert.equal(c.current.busy, false);
});

test("CARD simple product with NO variation attributes: direct add as 'Default'; second press merges into the same line", async () => {
  freshCart(); resetEnv({ product: product([SIMPLE]) });
  const c = renderHook(() => useProductCardPurchase({ id: "p1", variationCount: 1, inStock: true }));
  await press(c); await press(c);
  const items = useCartStore.getState().items;
  assert.equal(items.length, 1);
  assert.deepEqual([items[0].productVariationId, items[0].variant, items[0].quantity], ["v-simple", "Default", 2]);
});

test("CARD unknown variation count: the click asks the product endpoint and routes by the ANSWER", async () => {
  freshCart(); resetEnv({ product: product(MULTI) });
  let c = renderHook(() => useProductCardPurchase({ id: "p1" }));
  await press(c);
  assert.equal(c.current.quickViewOpen, true, "server says 3 variations -> Quick View");
  assert.equal(useCartStore.getState().items.length, 0);
  freshCart(); resetEnv({ product: product([SIMPLE]) });
  c = renderHook(() => useProductCardPurchase({ id: "p1" }));
  await press(c);
  assert.equal(useCartStore.getState().items.length, 1, "server says 1 variation -> direct add");
});

test("CARD stale list: list said 1 variation but the live product now has several -> Quick View, never a blind add", async () => {
  freshCart(); resetEnv({ product: product(MULTI) });
  const c = renderHook(() => useProductCardPurchase({ id: "p1", variationCount: 1, inStock: true }));
  await press(c);
  assert.equal(c.current.quickViewOpen, true);
  assert.equal(useCartStore.getState().items.length, 0);
});

test("CARD out of stock / unavailable: disabled button; and a live out-of-stock answer is refused with a message", async () => {
  freshCart(); resetEnv({ product: product([V("v-x", [], 0)]) });
  let c = renderHook(() => useProductCardPurchase({ id: "p1", variationCount: 1, inStock: false }));
  assert.deepEqual([c.current.label, c.current.disabled], ["Out of Stock", true]);
  await press(c);
  assert.equal(globalThis.__fetches.length, 0, "a disabled button does nothing");
  // list thought it was in stock, the live product is not
  c = renderHook(() => useProductCardPurchase({ id: "p1", variationCount: 1, inStock: true }));
  await press(c);
  assert.match(globalThis.__toasts.at(-1).m, /out of stock/);
  assert.equal(useCartStore.getState().items.length, 0);
  c = renderHook(() => useProductCardPurchase({ id: "p1", variationCount: 0 }));
  assert.deepEqual([c.current.label, c.current.disabled], ["Unavailable", true]);
  c = renderHook(() => useProductCardPurchase({ variationCount: 1, inStock: true }));
  assert.equal(c.current.disabled, true, "no product id");
});

test("CARD failures are handled: network error and 404 show a message, nothing is added, the button recovers", async () => {
  freshCart(); resetEnv({ product: product([SIMPLE]) });
  globalThis.__fetchProduct = async () => { throw new Error("network"); };
  const c = renderHook(() => useProductCardPurchase({ id: "p1", variationCount: 1, inStock: true }));
  await press(c);
  assert.match(globalThis.__toasts.at(-1).m, /couldn't add this item/);
  assert.equal(c.current.busy, false, "button usable again");
  globalThis.__fetchProduct = async () => { const e = new Error("nf"); e.response = { status: 404 }; throw e; };
  await press(c);
  assert.match(globalThis.__toasts.at(-1).m, /currently unavailable/);
  assert.equal(useCartStore.getState().items.length, 0);
});

test("CARD double tap adds ONCE (the second tap while the first is in flight is ignored)", async () => {
  freshCart(); resetEnv({ product: product([SIMPLE]) });
  let release; const gate = new Promise((r) => (release = r));
  globalThis.__fetchProduct = async () => { await gate; return { data: product([SIMPLE]) }; };
  const c = renderHook(() => useProductCardPurchase({ id: "p1", variationCount: 1, inStock: true }));
  const first = c.current.onPurchase();
  const second = c.current.onPurchase();           // tapped again while loading
  assert.equal(c.current.label, "Adding…");
  release();
  await Promise.all([first, second]);
  assert.equal(globalThis.__fetches.length, 1);
  assert.equal(useCartStore.getState().items[0].quantity, 1);
});

test("CARD already-maxed line: direct add is refused with a message and the cart is unchanged", async () => {
  freshCart(); resetEnv({ product: product([SIMPLE]) }); // stock 4
  useCartStore.getState().addItem(P.buildCartItem(product([SIMPLE]), SIMPLE, "Default"), 4);
  const c = renderHook(() => useProductCardPurchase({ id: "p1", variationCount: 1, inStock: true }));
  await press(c);
  assert.equal(globalThis.__toasts.at(-1).type, "error");
  assert.equal(useCartStore.getState().items[0].quantity, 4);
});

// ---------------------------------------------------------------------------------------------------------------- wiring: both cards, preserved actions, mobile
test("both product cards use the ONE shared hook and keep wishlist, product links, Quick View and Buy Now", () => {
  const grid = src("src/components/common/ProductsCard/index.tsx");
  const tile = src("src/components/Home/LiveProductTile.tsx");
  for (const [name, code] of [["ProductsCard", grid], ["LiveProductTile", tile]]) {
    assert.match(code, /useProductCardPurchase\(product\)/, name);
    assert.match(code, /purchase\.onPurchase/, name);
    assert.match(code, /purchase\.disabled/, name);
    assert.match(code, /QuickViewModal/, name);
    assert.match(code, /label="Quick View"|>\s*Quick View\s*</, `${name}: Quick View button kept`);
    assert.match(code, /\/products\/\$\{product\.slug\}/, `${name}: product link kept`);
    assert.match(code, /purchase\.quickViewOpen/, name);
  }
  assert.match(grid, /WishlistButton/);
  assert.match(grid, /<BuyText \/>/, "Buy Now kept");
  assert.match(tile, /WishHeart/);
  assert.match(tile, /label="Buy Now"/);
  // no second Quick View implementation
  assert.ok(!/function QuickView|const QuickView/.test(grid + tile + src("src/hooks/useProductCardPurchase.ts")));
});

test("mobile/desktop: purchase button is a full-width, touch-sized control; Quick View modal scrolls inside the viewport", () => {
  assert.match(src("src/components/common/ProductsCard/index.tsx"), /col-span-2 flex h-10 /, "full-width, 40px tall");
  assert.match(src("src/components/Home/ProductTile.tsx"), /wide \? "col-span-2" : ""/);
  const qv = src("src/components/ui/QuickViewModal.tsx");
  assert.match(qv, /max-h-\[90vh\] overflow-y-auto/);
  assert.match(qv, /w-full max-w-lg/);
  assert.match(qv, /fixed inset-0/);
});

test("the list transformer exposes variationCount / inStock (undefined when the row has no variations key)", async () => {
  const { mapProductToCardProps } = await import("../../src/services/productTransformer.ts");
  const row = { id: "p", slug: "s", name: "N", variations: [{ id: "a", price: 1, inventory: { quantity: 0 } }, { id: "b", price: 1, inventory: { quantity: 2 } }] };
  const m = mapProductToCardProps(row);
  assert.deepEqual([m.variationCount, m.inStock], [2, true]);
  assert.deepEqual([mapProductToCardProps({ ...row, variations: [{ id: "a", price: 1, inventory: { quantity: 0 } }] }).inStock], [false]);
  assert.equal(mapProductToCardProps({ id: "p" }).variationCount, undefined);
  assert.equal(mapProductToCardProps({ id: "p", variations: [] }).variationCount, 0);
});

test("QuickView uses the shared add helper and reports an impossible combination instead of a dead 'Select options'", () => {
  const qv = src("src/components/ui/QuickViewModal.tsx");
  assert.match(qv, /addVariationToCart\(addItem as any, product, selectedVariation as any, quantity, variantLabel\)/);
  assert.match(qv, /This combination isn&apos;t available/);
  assert.match(qv, /Combination unavailable/);
  assert.match(qv, /disabled=\{!selectedVariation \|\| availableStock <= 0\}/, "Add to Cart stays disabled until a valid in-stock variation is selected");
});
