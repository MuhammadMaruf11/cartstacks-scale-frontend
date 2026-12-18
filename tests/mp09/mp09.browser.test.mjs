// Mini Phase 09 - REAL-BROWSER tests (headless Chromium via Playwright). Run: node --test tests/mp09/mp09.browser.test.mjs
// REAL (bundled from the project source and run in Chromium): MobileBottomNav, useHideOnScroll, scrollVisibility, ProductsCard,
//   ProductTile, ShopCard, the three loading skeletons; Tailwind compiled from the project's own classes + theme + the real
//   :root block of globals.css. Banner / sticky-bar / cookie-pill / spacer checks use the EXACT class strings extracted from the
//   real source files (not the full components - those need Swiper/antd/Next).
// STAND-INS: next/link, next/navigation, next/image (mirrors the `fill` inline style), js-cookie, zustand stores, QuickViewModal,
//   WishlistButton, useProductCardPurchase, BuyText, HomeIcon; images are inline SVG / a fake https://img.test host.
// NOT COVERED: real Next.js SSR/routing, Swiper (HeroSlider's own CSS), real devices, iOS Safari / Android Chrome / Firefox,
//   real touch momentum scrolling and the real URL-bar collapse. "Viewport" tests are Chromium at those pixel sizes.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { have, build, resolveTool } from "./browser/build.mjs";

const AVAILABLE = have();
const skip = AVAILABLE ? false : "esbuild / react / tailwindcss / playwright not installed in this environment";
let browser, bundle;
const MOBILES = [[320, 568], [360, 640], [375, 667], [390, 844], [414, 896], [430, 932]];
const WIDE = [[768, 1024], [1024, 768], [1280, 900], [1920, 1080]];

before(async () => {
  if (!AVAILABLE) return;
  const pw = await import(pathToFileURL(resolveTool("playwright")).href);
  const { chromium } = pw.chromium ? pw : pw.default;
  bundle = await build();
  browser = await chromium.launch();
});
after(async () => browser?.close());

const INSTRUMENT = () => {
  // Track ACTIVE listener registrations (add minus remove) per target kind, and rAF calls.
  const reg = new Set();
  let n = 0;
  const ids = new WeakMap();
  const idOf = (o) => ids.get(o) ?? (ids.set(o, ++n), n);
  const kind = (t) => (t === window ? "W" : t === document ? "D" : t instanceof MediaQueryList ? "M" : "O");
  const cap = (o) => (typeof o === "boolean" ? o : !!(o && o.capture));
  const add = EventTarget.prototype.addEventListener, rem = EventTarget.prototype.removeEventListener;
  EventTarget.prototype.addEventListener = function (type, fn, o) { if (fn) reg.add(`${kind(this)}|${type}|${idOf(this)}|${idOf(fn)}|${cap(o)}`); return add.call(this, type, fn, o); };
  EventTarget.prototype.removeEventListener = function (type, fn, o) { if (fn) reg.delete(`${kind(this)}|${type}|${idOf(this)}|${idOf(fn)}|${cap(o)}`); return rem.call(this, type, fn, o); };
  window.__active = (k, type) => [...reg].filter((r) => r.startsWith(`${k}|${type}|`)).length;
  window.__rafCalls = 0;
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => { window.__rafCalls++; return raf(cb); };
};

async function open(viewport, query = "", { mobile = true, reducedMotion, insets, loggedIn, routeImages = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: viewport[0], height: viewport[1] }, isMobile: mobile && viewport[0] < 768, hasTouch: mobile && viewport[0] < 768, deviceScaleFactor: 1, reducedMotion });
  await ctx.route("http://app.test/**", (route) => {
    const u = new URL(route.request().url());
    if (u.pathname === "/app.js") return route.fulfill({ contentType: "text/javascript", body: bundle.js });
    return route.fulfill({ contentType: "text/html", body: bundle.html });
  });
  if (routeImages) {
    await ctx.route("https://img.test/**", async (route) => {
      const d = Number(new URL(route.request().url()).searchParams.get("d") ?? 0);
      if (d) await new Promise((r) => setTimeout(r, d));
      const url = route.request().url();
      const pm = url.match(/\/p(\d+)\.svg/);
      let [w, h] = url.includes("logo") ? [100, 100] : [800, 300];
      if (pm) [w, h] = Number(pm[1]) % 2 ? [400, 200] : [200, 400]; // odd = landscape 2:1, even = portrait 1:2
      await route.fulfill({ contentType: "image/svg+xml", body: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><rect width="100%" height="100%" fill="#2563eb"/><circle cx="${w / 2}" cy="${h / 2}" r="${Math.min(w, h) / 6}" fill="#00ff00"/></svg>` });
    });
  }
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.addInitScript(INSTRUMENT);
  if (loggedIn) await page.addInitScript(() => { window.__loggedIn = true; });
  let cdp;
  if (insets) {
    cdp = await ctx.newCDPSession(page);
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets });
  }
  await page.goto(`http://app.test/${query}`, { waitUntil: "domcontentloaded" }); // NOT "load": delayed images must still be in flight
  await page.waitForFunction(() => window.__ready === true);
  await frames(page, 3);
  page.__errors = errors; page.__ctx = ctx; page.__cdp = cdp;
  return page;
}
const frames = (page, n = 3) => page.evaluate((k) => new Promise((res) => { let i = 0; const f = () => (++i >= k ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const scrollTo = async (page, y) => { await page.evaluate((v) => window.scrollTo(0, v), y); await frames(page, 3); };
const scrollBy = async (page, dy) => { await page.evaluate((v) => window.scrollBy(0, v), dy); await frames(page, 3); };
const Y = (page) => page.evaluate(() => Math.round(window.scrollY));
const nav = (page) => page.getByTestId("mobile-bottom-nav");
const isVisible = async (page) => (await nav(page).getAttribute("data-visible")) === "true";
const rect = (loc) => loc.evaluate((e) => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height }; });
const VH = (page) => page.evaluate(() => window.innerHeight);
const settleTransition = (page) => page.waitForTimeout(420);
const watchCls = (page) => page.evaluate(() => { window.__cls = 0; window.__po = new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__cls += e.value; /* no hadRecentInput filter: emulated touch marks load-time shifts as "input" */ }); window.__po.observe({ type: "layout-shift", buffered: false }); });
const readCls = async (page) => { await page.waitForTimeout(250); return page.evaluate(() => { for (const e of window.__po.takeRecords()) window.__cls += e.value; return window.__cls; }); };
const close = async (page) => { assert.deepEqual(page.__errors, [], "no page/console errors"); await page.__ctx.close(); };
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ""} expected ${b} +-${tol}, got ${a}`);

// ======================================================================== Objective B: mobile footer
test("[BROWSER] initial state: visible, flush with the bottom edge, at the top of the page (6 mobile viewport sizes)", { skip }, async () => {
  for (const vp of MOBILES) {
    const page = await open(vp, "?s=footer");
    assert.equal(await isVisible(page), true, `${vp}`);
    const r = await rect(nav(page));
    near(r.bottom, vp[1], 0.5, `nav bottom @${vp}`);
    near(r.width, vp[0], 0.5, "nav spans the width");
    assert.equal(await nav(page).evaluate((e) => e.inert), false);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.mobileNav), "visible");
    await close(page);
  }
});

test("[BROWSER] scroll down hides, scroll up shows, top keeps it visible (6 mobile viewport sizes)", { skip }, async () => {
  for (const vp of MOBILES) {
    const page = await open(vp, "?s=footer");
    await scrollTo(page, 400);
    assert.equal(await isVisible(page), false, `hidden after scrolling down @${vp}`);
    await settleTransition(page);
    const hidden = await rect(nav(page));
    assert.ok(hidden.top >= vp[1] - 0.5, `nav fully below the viewport when hidden @${vp}: top=${hidden.top}`);
    assert.equal(await nav(page).evaluate((e) => e.inert), true, "hidden nav is inert");
    assert.equal(await page.evaluate(() => document.documentElement.dataset.mobileNav), "hidden");
    await scrollBy(page, -40);
    assert.equal(await isVisible(page), true, `shown after scrolling up @${vp}`);
    await settleTransition(page);
    near((await rect(nav(page))).bottom, vp[1], 0.5, "back on screen");
    assert.equal(await nav(page).evaluate((e) => e.inert), false);
    await scrollTo(page, 600); // hide again, then go to the very top
    assert.equal(await isVisible(page), false);
    await scrollTo(page, 0);
    assert.equal(await isVisible(page), true, "top of page -> visible");
    await close(page);
  }
});

test("[BROWSER] within the top zone it is always visible; just past it, a downward swipe hides", { skip }, async () => {
  const page = await open([390, 844], "?s=footer");
  for (const y of [4, 10, 16]) { await scrollTo(page, y); assert.equal(await isVisible(page), true, `y=${y}`); }
  await scrollTo(page, 60);
  assert.equal(await isVisible(page), false);
  await scrollTo(page, 10);
  assert.equal(await isVisible(page), true);
  await close(page);
});

test("[BROWSER] tiny movements below the threshold never flip it; reaching the threshold does", { skip }, async () => {
  const page = await open([390, 844], "?s=footer");
  await scrollTo(page, 800);
  await scrollBy(page, -60);
  assert.equal(await isVisible(page), true);
  for (let i = 0; i < 12; i++) { await scrollBy(page, 5); await scrollBy(page, -5); }
  assert.equal(await isVisible(page), true, "10 px zig-zags: no flip");
  await scrollBy(page, 6);
  assert.equal(await isVisible(page), true, "6px down is below the 12px threshold");
  await scrollBy(page, 5);
  assert.equal(await isVisible(page), true, "11px total still below");
  await scrollBy(page, 2);
  assert.equal(await isVisible(page), false, "13px of downward travel hides");
  for (let i = 0; i < 12; i++) { await scrollBy(page, -5); await scrollBy(page, 5); }
  assert.equal(await isVisible(page), false, "zig-zag while hidden: stays hidden");
  await scrollBy(page, -13);
  assert.equal(await isVisible(page), true);
  await close(page);
});

test("[BROWSER] rapid direction changes: no flicker, only a full threshold in the new direction flips", { skip }, async () => {
  const page = await open([390, 844], "?s=footer");
  await scrollTo(page, 1000);
  assert.equal(await isVisible(page), false);
  // record every data-visible mutation to prove there is no flicker
  await page.evaluate(() => { window.__flips = []; new MutationObserver(() => window.__flips.push(document.querySelector('[data-testid="mobile-bottom-nav"]').dataset.visible)).observe(document.querySelector('[data-testid="mobile-bottom-nav"]'), { attributes: true, attributeFilter: ["data-visible"] }); });
  for (let i = 0; i < 25; i++) await scrollBy(page, i % 2 ? 9 : -9);
  assert.deepEqual(await page.evaluate(() => window.__flips), [], "no flips during 25 rapid +-9px reversals");
  await scrollBy(page, -14);
  assert.deepEqual(await page.evaluate(() => window.__flips), ["true"]);
  await scrollBy(page, 14);
  assert.deepEqual(await page.evaluate(() => window.__flips), ["true", "false"]);
  // many scroll events inside ONE frame (a fast fling) -> one decision, not one per event
  const flipsBefore = await page.evaluate(() => window.__flips.length);
  await page.evaluate(() => { for (let i = 0; i < 40; i++) window.scrollBy(0, -3); });
  await frames(page, 3);
  assert.equal(await isVisible(page), true);
  assert.equal(await page.evaluate(() => window.__flips.length), flipsBefore + 1);
  await close(page);
});

test("[BROWSER] when scrolling stops the last state is retained (hidden stays hidden, shown stays shown)", { skip }, async () => {
  const page = await open([390, 844], "?s=footer");
  await scrollTo(page, 900);
  assert.equal(await isVisible(page), false);
  await page.waitForTimeout(1200);
  assert.equal(await isVisible(page), false);
  await scrollBy(page, -30);
  assert.equal(await isVisible(page), true);
  await page.waitForTimeout(1200);
  assert.equal(await isVisible(page), true);
  await close(page);
});

test("[BROWSER] the hide/show is a smooth 300ms transform transition (many intermediate frames, monotonic, no jump)", { skip }, async () => {
  const page = await open([390, 844], "?s=footer");
  const cs = await nav(page).evaluate((e) => { const s = getComputedStyle(e); return { prop: s.transitionProperty, dur: s.transitionDuration, fn: s.transitionTimingFunction }; });
  assert.match(cs.prop, /transform/); assert.equal(cs.dur, "0.3s"); assert.match(cs.fn, /cubic-bezier|ease/);
  await scrollTo(page, 600); // hide, then record the SHOW animation and the HIDE animation
  await settleTransition(page);
  const sample = async (action) => {
    await page.evaluate(() => { window.__t = []; const el = document.querySelector('[data-testid="mobile-bottom-nav"]'); const t0 = performance.now(); const loop = () => { window.__t.push(el.getBoundingClientRect().top); if (performance.now() - t0 < 700) requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
    await action();
    await page.waitForTimeout(750);
    return page.evaluate(() => window.__t);
  };
  const up = await sample(() => page.evaluate(() => window.scrollBy(0, -40)));
  const vh = 844;
  const mid = up.filter((v) => v < vh - 1 && v > vh - 57 + 1);
  assert.ok(mid.length >= 4, `show: >=4 intermediate frames, got ${mid.length}`);
  for (let i = 1; i < up.length; i++) assert.ok(up[i] <= up[i - 1] + 0.01, "show moves monotonically up");
  const maxStep = Math.max(...up.slice(1).map((v, i) => Math.abs(v - up[i])));
  assert.ok(maxStep < 40, `no sudden jump (largest per-frame step ${maxStep.toFixed(1)}px of 57)`);
  const down = await sample(() => page.evaluate(() => window.scrollBy(0, 40)));
  for (let i = 1; i < down.length; i++) assert.ok(down[i] >= down[i - 1] - 0.01, "hide moves monotonically down");
  assert.ok(down.filter((v) => v > vh - 57 && v < vh - 1).length >= 4, "hide has intermediate frames");
  await close(page);
});

test("[BROWSER] prefers-reduced-motion disables the animation but keeps the behaviour", { skip }, async () => {
  const page = await open([390, 844], "?s=footer", { reducedMotion: "reduce" });
  assert.equal(await nav(page).evaluate((e) => getComputedStyle(e).transitionProperty), "none", "motion-reduce:transition-none -> no transition");
  await scrollTo(page, 500);
  assert.equal(await isVisible(page), false);
  await close(page);
});

test("[BROWSER] short pages: never hides when the page can barely (or not at all) scroll", { skip }, async () => {
  for (const [h, label] of [[300, "not scrollable"], [800, "scrolls 60px (< 80 min range)"]]) {
    const page = await open([390, 844], `?s=footer&h=${h}&bars=0`);
    const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    await scrollTo(page, Math.max(0, max));
    await scrollBy(page, -10); await scrollBy(page, 10);
    assert.equal(await isVisible(page), true, `${label} (max=${max}) stays visible`);
    // content must not sit under the visible nav, even at the very bottom
    const order = await rect(page.getByTestId("place-order"));
    const n = await rect(nav(page));
    assert.ok(order.bottom <= n.top + 0.5, `${label}: last button bottom ${order.bottom} <= nav top ${n.top}`);
    await close(page);
  }
  // just over the minimum range it behaves normally
  const page = await open([390, 844], "?s=footer&h=1000");
  await scrollTo(page, 150);
  assert.equal(await isVisible(page), false);
  await close(page);
});

test("[BROWSER] long page: last interactive element is reachable above the (visible or hidden) footer", { skip }, async () => {
  const page = await open([390, 844], "?s=footer&h=6000&bars=0");
  const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  await scrollTo(page, max);
  const order = await rect(page.getByTestId("place-order"));
  const spacer = await rect(page.getByTestId("mobile-nav-spacer"));
  near(spacer.height, 57, 0.5, "spacer = 56px row + 1px border (+ safe-area)");
  assert.ok(order.bottom <= 844 - 57 + 0.5, "last button ends above where the nav would be");
  assert.equal(await page.evaluate(() => { const r = document.querySelector('[data-testid="place-order"]').getBoundingClientRect(); const el = document.elementFromPoint(r.right - 24, r.top + r.height / 2); return el?.dataset.testid; }), "place-order", "button is the topmost element at its right end (the left end is under the floating cookie pill by design)");
  // Reaching the bottom with a jump (End key / "scroll to bottom" link) shows the nav; the last button must still be clear of it.
  await scrollTo(page, 100);
  await scrollTo(page, max);
  assert.equal(await isVisible(page), true, "a jump to the bottom leaves the nav visible");
  await settleTransition(page);
  const o2 = await rect(page.getByTestId("place-order")); const n2 = await rect(nav(page));
  assert.ok(o2.bottom <= n2.top + 0.5, `at the very bottom the button (bottom ${o2.bottom}) is clear of the visible nav (top ${n2.top})`);
  await close(page);
});

test("[BROWSER] different / changing content heights do not make it flicker", { skip }, async () => {
  const page = await open([390, 844], "?s=footer&h=3000");
  await scrollTo(page, 800);
  assert.equal(await isVisible(page), false);
  await page.evaluate(() => { window.__flips = []; new MutationObserver(() => window.__flips.push(1)).observe(document.querySelector('[data-testid="mobile-bottom-nav"]'), { attributes: true, attributeFilter: ["data-visible"] }); });
  await page.evaluate(() => window.__setHeight(12000)); // lazy content / images growing the page
  await frames(page, 4);
  assert.equal(await isVisible(page), false);
  assert.equal((await page.evaluate(() => window.__flips)).length, 0, "growing the page does not flip the nav");
  await page.evaluate(() => window.__setHeight(500)); // page becomes short
  await frames(page, 4);
  assert.equal(await isVisible(page), true, "page no longer scrollable -> visible");
  await close(page);
});

test("[BROWSER] back-to-top, route change, back/forward-cache restore and programmatic jumps -> sensible state", { skip }, async () => {
  const page = await open([390, 844], "?s=footer");
  await scrollTo(page, 1000);
  assert.equal(await isVisible(page), false);
  await scrollTo(page, 0); // back-to-top button / status-bar tap
  assert.equal(await isVisible(page), true);
  await scrollTo(page, 1000);
  assert.equal(await isVisible(page), false);
  await page.evaluate(() => window.__navigate("/wishlist")); // client-side route change
  await frames(page, 4);
  assert.equal(await isVisible(page), true, "route change re-shows the nav");
  await scrollBy(page, 100);
  assert.equal(await isVisible(page), false, "and it keeps working after the reset");
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
  await frames(page, 4);
  assert.equal(await isVisible(page), true, "bfcache restore re-syncs to visible");
  // huge programmatic jump (anchor link / scroll restoration) is not a swipe
  await scrollTo(page, 100);
  await scrollTo(page, 4500);
  assert.equal(await isVisible(page), true, "jump of 4400px keeps it visible");
  await scrollBy(page, 60);
  assert.equal(await isVisible(page), false, "next real swipe hides it");
  await close(page);
});

test("[BROWSER] hidden while an input is focused (keyboard / forms), back when focus leaves; buttons do not hide it", { skip }, async () => {
  const page = await open([390, 844], "?s=footer");
  await page.getByTestId("focusable-button").focus();
  assert.equal(await isVisible(page), true);
  await page.getByTestId("field").focus();
  await frames(page, 2);
  assert.equal(await isVisible(page), false, "input focus hides");
  await page.keyboard.type("0171");
  assert.equal(await isVisible(page), false);
  await page.getByTestId("focusable-button").focus();
  await frames(page, 2);
  assert.equal(await isVisible(page), true, "focus moves to a button -> shown");
  await page.getByTestId("field").focus(); await page.getByTestId("field").blur(); await frames(page, 2);
  assert.equal(await isVisible(page), true);
  await close(page);
});

test("[BROWSER] existing navigation preserved: links/hrefs, active state, cart click, login vs orders; hidden nav is not clickable", { skip }, async () => {
  const page = await open([390, 844], "?s=footer");
  const links = await nav(page).locator("a").evaluateAll((as) => as.map((a) => [a.textContent.trim(), a.getAttribute("href")]));
  assert.deepEqual(links, [["Home", "/"], ["Wishlist", "/wishlist"], ["Login", "/account/login"]]);
  assert.match(await nav(page).locator("a", { hasText: "Home" }).getAttribute("class"), /font-semibold/, "active route styling");
  await nav(page).getByRole("button", { name: /Cart/ }).click();
  assert.equal(await page.evaluate(() => window.__cartOpened), 1, "Cart button still opens the cart");
  await scrollTo(page, 700);
  await settleTransition(page);
  const hit = await page.evaluate(() => { const el = document.elementFromPoint(innerWidth / 2, innerHeight - 8); return !!el?.closest('[data-testid="mobile-bottom-nav"]'); });
  assert.equal(hit, false, "nothing in the hidden nav can be tapped");
  await scrollBy(page, -30); await settleTransition(page);
  assert.equal(await page.evaluate(() => !!document.elementFromPoint(innerWidth / 2, innerHeight - 8)?.closest('[data-testid="mobile-bottom-nav"]')), true);
  await close(page);
  const page2 = await open([390, 844], "?s=footer", { loggedIn: true });
  assert.deepEqual(await nav(page2).locator("a").evaluateAll((as) => as.map((a) => a.getAttribute("href"))), ["/", "/wishlist", "/account/orders"]);
  await close(page2);
});

test("[BROWSER] other fixed bottom bars follow the nav (sticky add-to-cart bar, cookie pill) and sit flush / clear of it", { skip }, async () => {
  const page = await open([390, 844], "?s=footer");
  const bar = page.getByTestId("sticky-bar"), pill = page.getByTestId("cookie-pill");
  let n = await rect(nav(page)), b = await rect(bar), p = await rect(pill);
  near(b.bottom, n.top, 0.5, "sticky bar sits flush on top of the nav (was 1px under it before MP09)");
  near(p.bottom, n.top - 16, 0.5, "cookie pill 1rem above the nav");
  await scrollTo(page, 700); await settleTransition(page);
  b = await rect(bar); p = await rect(pill);
  near(b.bottom, 844, 0.5, "sticky bar drops to the screen bottom with the nav");
  near(p.bottom, 844 - 16, 0.5, "pill drops with it");
  await scrollBy(page, -30); await settleTransition(page);
  n = await rect(nav(page)); b = await rect(bar);
  near(b.bottom, n.top, 0.5, "and comes back together");
  await close(page);
});

test("[BROWSER] safe-area: bottom inset is added to the nav, the spacer and the bars, and a hidden nav is fully off-screen (CDP safe-area emulation)", { skip }, async () => {
  let page;
  try { page = await open([390, 844], "?s=footer", { insets: { top: 0, bottom: 34, left: 0, right: 0 } }); }
  catch (e) { return assert.fail(`Chromium could not emulate safe-area insets: ${e.message}`); }
  const pad = await nav(page).evaluate((e) => getComputedStyle(e).paddingBottom);
  assert.equal(pad, "34px", "nav pads by the inset");
  let n = await rect(nav(page));
  near(n.height, 56 + 1 + 34, 0.5, "nav = row + border + inset");
  near((await rect(page.getByTestId("mobile-nav-spacer"))).height, 91, 0.5, "spacer matches nav height incl. inset");
  near((await rect(page.getByTestId("sticky-bar"))).bottom, n.top, 0.5, "bar flush on nav");
  assert.match(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--mobile-nav-height").trim()), /^calc\(3\.5rem \+ 1px \+ 34px\)$/, "var resolves env() to the emulated inset");
  await scrollTo(page, 700); await settleTransition(page);
  n = await rect(nav(page));
  assert.ok(n.top >= 844 - 0.5, `hidden nav (incl. its inset padding) fully off-screen: top=${n.top}`);
  const b = await rect(page.getByTestId("sticky-bar"));
  near(b.bottom, 844, 0.5, "sticky bar at the screen bottom...");
  assert.equal(await page.getByTestId("sticky-bar").evaluate((e) => getComputedStyle(e).paddingBottom), "46px", "...with 12px + 34px inset padding so it clears the home indicator");
  const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  await scrollTo(page, max);
  const order = await rect(page.getByTestId("place-order"));
  assert.ok(order.bottom <= 844 - 91 + 0.5, "last button clear of where the nav (+inset) would be");
  await close(page);
});

test("[BROWSER] desktop / tablet-landscape behaviour unchanged: nav hidden, no scroll listener, offsets zero (>= 768px)", { skip }, async () => {
  for (const vp of WIDE) {
    const page = await open(vp, "?s=footer");
    assert.equal(await nav(page).evaluate((e) => getComputedStyle(e).display), "none", `nav display:none @${vp}`);
    assert.equal(await page.evaluate(() => __active("W", "scroll")), 0, `no scroll listener @${vp}`);
    assert.equal(await page.evaluate(() => __active("D", "focusin")), 0);
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--mobile-nav-height").trim()), "0px");
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('[data-testid="mobile-nav-spacer"]')).display), "none", "spacer md:hidden");
    await scrollTo(page, 900);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.mobileNav), "visible", "desktop state never changes");
    const bar = await rect(page.getByTestId("sticky-bar"));
    near(bar.bottom, vp[1], 0.5, "sticky bar at bottom-0 on desktop");
    near((await rect(page.getByTestId("cookie-pill"))).bottom, vp[1] - 12, 0.5, "cookie pill md:bottom-3");
    await close(page);
  }
});

test("[BROWSER] listener lifecycle: exactly one scroll listener on mobile; none on desktop; re-attach on rotate; zero after unmount; no leaks over cycles", { skip }, async () => {
  const page = await open([390, 844], "?s=footer");
  const counts = () => page.evaluate(() => ({ scroll: __active("W", "scroll"), pageshow: __active("W", "pageshow"), focusin: __active("D", "focusin"), focusout: __active("D", "focusout"), mq: __active("M", "change") }));
  assert.deepEqual(await counts(), { scroll: 1, pageshow: 1, focusin: 1, focusout: 1, mq: 1 });
  for (let i = 0; i < 30; i++) await scrollBy(page, i % 2 ? -30 : 60); // lots of hide/show cycles
  assert.deepEqual(await counts(), { scroll: 1, pageshow: 1, focusin: 1, focusout: 1, mq: 1 }, "no accumulation across 30 cycles");
  await page.setViewportSize({ width: 1280, height: 800 }); // rotate / resize to desktop
  await page.waitForFunction(() => __active("W", "scroll") === 0);
  assert.deepEqual(await counts(), { scroll: 0, pageshow: 0, focusin: 0, focusout: 0, mq: 1 }, "detached on desktop; only the (cheap) media-query listener remains");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => __active("W", "scroll") === 1);
  assert.equal(await isVisible(page), true);
  await scrollTo(page, 900);
  assert.equal(await isVisible(page), false, "works again after re-attach");
  // a burst of scroll events inside one frame costs one rAF, not one per event
  await frames(page, 2);
  await page.evaluate(() => { window.__rafCalls = 0; for (let i = 0; i < 200; i++) window.dispatchEvent(new Event("scroll")); });
  assert.ok((await page.evaluate(() => window.__rafCalls)) <= 1, "200 scroll events in one task -> at most 1 requestAnimationFrame");
  await frames(page, 2);
  // unmount (leaving the storefront) removes everything, including a pending frame
  await page.evaluate(() => { window.dispatchEvent(new Event("scroll")); window.__unmount(); });
  await frames(page, 3);
  assert.deepEqual(await counts(), { scroll: 0, pageshow: 0, focusin: 0, focusout: 0, mq: 0 }, "everything removed on unmount");
  assert.equal(await page.evaluate(() => document.documentElement.dataset.mobileNav ?? "none"), "none", "root data attribute cleaned up");
  await page.evaluate(() => { window.dispatchEvent(new Event("scroll")); window.scrollTo(0, 50); });
  await frames(page, 3);
  await close(page);
});

// ======================================================================== Objective A: image ratios
const CARD_VIEWPORTS = [[320, 568], [360, 640], [390, 844], [414, 896], [768, 1024], [1024, 768], [1280, 900], [1920, 1080]];

test("[BROWSER] product cards: image box is 1:1 and the image fills it with object-fit: cover (8 viewport sizes, portrait AND landscape source images)", { skip }, async () => {
  for (const vp of CARD_VIEWPORTS) {
    const page = await open(vp, "?s=cards");
    const boxes = await page.getByTestId("product-card-cell").evaluateAll((cells) => cells.map((c) => { const a = c.querySelector("a.aspect-square"); const img = a.querySelector("img"); const r = a.getBoundingClientRect(), i = img.getBoundingClientRect(); return { w: r.width, h: r.height, iw: i.width, ih: i.height, fit: getComputedStyle(img).objectFit }; }));
    assert.equal(boxes.length, 4);
    for (const b of boxes) {
      near(b.w, b.h, 1, `card image box ${b.w}x${b.h} @${vp} is square`);
      near(b.iw, b.w, 1); near(b.ih, b.h, 1);
      assert.equal(b.fit, "cover");
    }
    assert.equal(new Set(boxes.map((b) => Math.round(b.h))).size, 1, `all cards share one image height @${vp} (portrait + landscape sources)`);
    assert.ok(boxes[0].w >= 100, "sane size");
    await close(page);
  }
});

test("[BROWSER] ProductTile (homepage rails): all four variants are 1:1 with object-fit: cover, including 'wide' (was 4:3)", { skip }, async () => {
  for (const vp of [[360, 640], [768, 1024], [1280, 900]]) {
    const page = await open(vp, "?s=cards");
    for (const v of ["rail", "flash", "wide", "grid"]) {
      const m = await page.getByTestId(`tile-${v}`).evaluate((el) => { const box = el.querySelector(".aspect-square"); const img = box.querySelector("img"); const r = box.getBoundingClientRect(); return { w: r.width, h: r.height, fit: getComputedStyle(img).objectFit }; });
      near(m.w, m.h, 1, `${v} tile @${vp}`); assert.equal(m.fit, "cover");
    }
    await close(page);
  }
});

test("[BROWSER] no distortion: pixel check - a circle in a 2:1 / 1:2 source stays circular inside the 1:1 card box (object-fit: cover); a 'fill' control proves the check can fail", { skip }, async () => {
  for (const vp of [[390, 844], [1280, 900]]) {
    const page = await open(vp, "?s=cards");
    const measure = async (cardIndex, forceFill) => {
      const box = page.getByTestId("product-card-cell").nth(cardIndex).locator("a.aspect-square");
      if (forceFill) await box.locator("img").evaluate((i) => (i.style.objectFit = "fill"));
      await page.waitForTimeout(100);
      const png = await box.screenshot();
      return page.evaluate(async (b64) => {
        const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
        const c = new OffscreenCanvas(bmp.width, bmp.height), g = c.getContext("2d"); g.drawImage(bmp, 0, 0);
        const d = g.getImageData(0, 0, bmp.width, bmp.height).data;
        let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
        for (let y = 0; y < bmp.height; y++) for (let x = 0; x < bmp.width; x++) { const k = (y * bmp.width + x) * 4; if (d[k + 1] > 200 && d[k] < 90 && d[k + 2] < 90) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
        return { w: x1 - x0 + 1, h: y1 - y0 + 1, cx: (x0 + x1) / 2 / bmp.width, cy: (y0 + y1) / 2 / bmp.height, W: bmp.width, H: bmp.height };
      }, png.toString("base64"));
    };
    for (const idx of [0, 1]) { // 0 = 200x400 portrait source, 1 = 400x200 landscape source
      const m = await measure(idx, false);
      assert.ok(m.w > 20, `circle found @${vp} idx${idx}`);
      near(m.w, m.h, 2, `circle stays round (${m.w}x${m.h}) @${vp} source#${idx}`);
      near(m.cx, 0.5, 0.02, "centred"); near(m.cy, 0.5, 0.02, "centred");
    }
    const bad = await measure(1, true);
    assert.ok(Math.abs(bad.w - bad.h) > 10, `control: object-fit fill DOES distort (${bad.w}x${bad.h}) - so the check is meaningful`);
    await close(page);
  }
});

test("[BROWSER] no layout shift while images load: boxes are reserved before the (delayed) image arrives; CLS stays 0", { skip }, async () => {
  for (const vp of [[390, 844], [1280, 900]]) {
    const page = await open(vp, "?s=cards&remote=1&delay=700");
    await watchCls(page);
    const snap = () => page.evaluate(() => [...document.querySelectorAll('[data-testid="product-card-cell"], [data-testid="shop-card-cell"]')].map((c) => { const r = c.getBoundingClientRect(); return [Math.round(r.top + scrollY), Math.round(r.height)]; }));
    const imgsLoaded = () => page.evaluate(() => [...document.querySelectorAll("img")].filter((i) => i.src.startsWith("https://img.test")).every((i) => i.complete && i.naturalWidth > 0));
    assert.equal(await imgsLoaded(), false, "images are still loading (delayed route) at the first snapshot");
    const before = await snap();
    await page.waitForFunction(() => [...document.querySelectorAll("img")].filter((i) => i.src.startsWith("https://img.test")).every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 8000 });
    await frames(page, 4);
    assert.deepEqual(await snap(), before, `card positions/heights identical before and after the images load @${vp}`);
    assert.equal(await readCls(page), 0, "CLS = 0");
    await close(page);
  }
});

test("[BROWSER] control: the CLS check CAN fail - an unsized image pushes the text below it when it loads", { skip }, async () => {
  const page = await open([390, 844], "?s=control");
  await watchCls(page);
  const y0 = await page.getByTestId("control-text").evaluate((e) => e.getBoundingClientRect().top);
  await page.waitForFunction(() => document.querySelector('[data-testid="control-img"]').complete);
  await frames(page, 4);
  assert.ok((await page.getByTestId("control-text").evaluate((e) => e.getBoundingClientRect().top)) > y0 + 20, "text moved down");
  assert.ok((await readCls(page)) > 0, "layout-shift observer reports it");
  await close(page);
});

test("[BROWSER] loading skeletons reserve exactly the card's 1:1 image box (skeleton -> card has no jump)", { skip }, async () => {
  for (const vp of [[360, 640], [1280, 900]]) {
    const page = await open(vp, "?s=cards");
    for (const id of ["skeleton-products", "skeleton-categories", "skeleton-category-slug"]) {
      const r = await page.getByTestId(id).locator(".aspect-square").first().evaluate((e) => { const b = e.getBoundingClientRect(); return [b.width, b.height]; });
      near(r[0], r[1], 1, `${id} @${vp}`);
    }
    await close(page);
  }
});

const BANNER_VIEWPORTS = [[320, 568], [360, 640], [390, 844], [768, 1024], [1024, 768], [1280, 900], [1920, 1080]];
test("[BROWSER] banners / covers / promo images: every wrapper is 16:9 at every viewport, image fills it with object-fit: cover", { skip }, async () => {
  for (const vp of BANNER_VIEWPORTS) {
    const page = await open(vp, "?s=banners");
    const rows = await page.locator("[data-name]").evaluateAll((els) => els.map((e) => { const box = e.querySelector('[data-role="box"]'), img = e.querySelector('[data-role="img"]'); const r = box.getBoundingClientRect(), i = img.getBoundingClientRect(); return { name: e.dataset.name, w: r.width, h: r.height, pw: box.clientWidth, ph: box.clientHeight, iw: i.width, ih: i.height, fit: getComputedStyle(img).objectFit }; }));
    assert.equal(rows.length, 11);
    for (const r of rows) {
      near(r.w / r.h, 16 / 9, 0.012, `${r.name} @${vp}: ${r.w.toFixed(1)}x${r.h.toFixed(1)}`);
      near(r.iw, r.pw, 1, `${r.name} image fills the box (padding box: borders excluded, like next/image fill)`); near(r.ih, r.ph, 1);
      assert.equal(r.fit, "cover", r.name);
    }
    await close(page);
  }
});

test("[BROWSER] 16:9 category header keeps its overlay text inside the box (worst-case long name + description) on small phones", { skip }, async () => {
  for (const vp of [[320, 568], [360, 640], [390, 844], [1280, 900]]) {
    const page = await open(vp, "?s=banners");
    const m = await page.getByTestId("banner-category-header").evaluate((e) => { const box = e.querySelector('[data-role="box"]'), ov = e.querySelector('[data-role="overlay"]'); const b = box.getBoundingClientRect(), o = ov.getBoundingClientRect(); return { boxH: b.height, ratio: b.width / b.height, top: o.top - b.top, bottom: b.bottom - o.bottom }; });
    near(m.ratio, 16 / 9, 0.012, "still 16:9 with text inside");
    assert.ok(m.top >= -0.5 && m.bottom >= -0.5, `overlay text fully inside the banner @${vp} (top gap ${m.top.toFixed(1)}, bottom gap ${m.bottom.toFixed(1)})`);
    await close(page);
  }
});

test("[BROWSER] ShopCard (real component): 16:9 cover + object-fit cover; logo box untouched (64x64)", { skip }, async () => {
  for (const vp of [[360, 640], [1280, 900]]) {
    const page = await open(vp, "?s=cards&remote=1");
    const m = await page.getByTestId("shop-card-cell").evaluate((c) => { const cover = c.querySelector(".aspect-video"); const r = cover.getBoundingClientRect(); const logoBox = c.querySelector("img[alt='Shop']:not([data-nimg='fill'])").parentElement.getBoundingClientRect(); return { ratio: r.width / r.height, fit: getComputedStyle(cover.querySelector("img")).objectFit, logo: [logoBox.width, logoBox.height] }; });
    near(m.ratio, 16 / 9, 0.012); assert.equal(m.fit, "cover"); assert.deepEqual(m.logo, [64, 64]);
    await close(page);
  }
});
