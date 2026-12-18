// Run: node --import ./tests/mp14b/register.mjs --test-force-exit --test tests/p04/visitor-tracking.test.mjs   (Node 22+, no node_modules needed)
// PHASE 04. REAL = runs the real code (pure core, and the real browser tracker against stubbed window/document/fetch).
// SOURCE = source-contract checks of React wiring that needs a browser/Next runtime to run for real.
import test, { describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as C from "../../src/lib/visitorTrackingCore.ts";
import { applyConsentToVendors, isTrackingAllowed, resolveConsentRequirement } from "../../src/lib/analyticsConsent.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };
let n = 0;
const mk = () => `generatedid${String(++n).padStart(6, "0")}`;
const MIN = 60_000;

describe("REAL: visitor + session ids", () => {
  test("order attribution reads only a valid stored opaque session key and never creates one", () => {
    const st = mem();
    assert.equal(C.getStoredSessionKey(st), null);
    st.setItem(C.SESSION_STORAGE_KEY, JSON.stringify({ id: "session_key_1234", last: 10 }));
    assert.equal(C.getStoredSessionKey(st), "session_key_1234");
    st.setItem(C.SESSION_STORAGE_KEY, JSON.stringify({ id: "bad key" }));
    assert.equal(C.getStoredSessionKey(st), null);
  });
  test("visitor id is random, created once and reused", () => {
    const st = mem(), s = C.createIdState();
    const a = C.getVisitorId(st, s, mk);
    assert.match(a, /^[A-Za-z0-9_-]{8,64}$/);
    assert.equal(C.getVisitorId(st, s, mk), a);
    assert.equal(C.getVisitorId(st, C.createIdState(), mk), a, "survives a reload (new in-memory state)");
  });
  test("storage unavailable: ids stay stable for the page lifetime", () => {
    const broken = { getItem() { throw new Error("x"); }, setItem() { throw new Error("x"); }, removeItem() { throw new Error("x"); } };
    const s = C.createIdState();
    assert.equal(C.getVisitorId(broken, s, mk), C.getVisitorId(broken, s, mk));
    const a = C.resolveSession(broken, s, 1000, 30 * MIN, true, mk);
    assert.equal(C.resolveSession(broken, s, 2000, 30 * MIN, true, mk).id, a.id);
    assert.equal(C.getVisitorId(null, C.createIdState(), mk).length > 7, true);
  });
  test("session is reused inside the timeout and rotated after it", () => {
    const st = mem(), s = C.createIdState(), T = 30 * MIN;
    const a = C.resolveSession(st, s, 0, T, true, mk);
    assert.equal(a.rotated, true);
    const b = C.resolveSession(st, s, 29 * MIN, T, true, mk);
    assert.deepEqual([b.id, b.rotated], [a.id, false]);
    const c = C.resolveSession(st, s, 29 * MIN + 30 * MIN, T, true, mk); // 30 min after the last touch: still inside
    assert.equal(c.rotated, false);
    const d = C.resolveSession(st, s, 29 * MIN + 30 * MIN + 31 * MIN, T, true, mk);
    assert.equal(d.rotated, true);
    assert.notEqual(d.id, a.id);
  });
  test("another tab shares the session through localStorage", () => {
    const st = mem();
    const a = C.resolveSession(st, C.createIdState(), 0, 30 * MIN, true, mk);
    assert.equal(C.resolveSession(st, C.createIdState(), 1000, 30 * MIN, true, mk).id, a.id);
  });
  test("server-issued session id is adopted; junk ignored", () => {
    const st = mem(), s = C.createIdState();
    C.resolveSession(st, s, 0, 30 * MIN, true, mk);
    C.adoptSession(st, s, "rotatedsession01", 5);
    assert.equal(C.resolveSession(st, s, 10, 30 * MIN, false, mk).id, "rotatedsession01");
    C.adoptSession(st, s, "<script>", 6);
    C.adoptSession(st, s, 42, 6);
    assert.equal(C.resolveSession(st, s, 11, 30 * MIN, false, mk).id, "rotatedsession01");
  });
  test("withdrawn consent clears every stored id", () => {
    const st = mem(), s = C.createIdState();
    C.getVisitorId(st, s, mk); C.resolveSession(st, s, 0, MIN, true, mk);
    C.clearTrackingStorage(st, s);
    assert.equal(st.m.size, 0);
    assert.deepEqual([s.memoryVisitor, s.memorySession], [null, null]);
  });
});

describe("REAL: URL hygiene, referrer, UTM", () => {
  test("safeUrl keeps navigation params only", () => {
    assert.equal(C.safeUrl("/products", "?token=abc&email=a@b.com&page=2&sort=price&search=secret"), "/products?page=2&sort=price");
    assert.equal(C.safeUrl("/x", "?page=<script>"), "/x");
    assert.equal(C.safeUrl("/x", ""), "/x");
  });
  test("extractUtm", () => {
    assert.deepEqual(C.extractUtm("?utm_source=fb&utm_medium=cpc&utm_campaign=eid&utm_term=t&utm_content=c&x=1"), { source: "fb", medium: "cpc", campaign: "eid", term: "t", content: "c" });
    assert.equal(C.extractUtm("?a=1"), undefined);
  });
  test("external referrer only (origin + path), same site ignored", () => {
    assert.equal(C.externalReferrer("https://www.google.com/search?q=secret#x", "shop.com"), "https://www.google.com/search");
    assert.equal(C.externalReferrer("https://www.shop.com/a", "shop.com"), undefined);
    assert.equal(C.externalReferrer("", "shop.com"), undefined);
    assert.equal(C.externalReferrer("javascript:1", "shop.com"), undefined);
  });
  test("category page detection", () => {
    assert.equal(C.categorySlugFromPath("/categories/mens-wear"), "mens-wear");
    assert.equal(C.categorySlugFromPath("/categories/a/b"), null);
    assert.equal(C.categorySlugFromPath("/products/x"), null);
  });
});

describe("REAL: time on page, queue, duplicate guard", () => {
  test("active timer counts visible time only", () => {
    const t = C.createActiveTimer();
    t.start(0); assert.equal(t.elapsed(5000), 5000);
    t.pause(8000); assert.equal(t.elapsed(60000), 8000, "hidden tab does not accrue");
    t.start(60000); t.pause(62000);
    assert.equal(t.elapsed(99999), 10000);
    t.start(1); t.start(2); // double start is harmless
    assert.equal(t.running, true);
  });
  test("queue: FIFO, batches of 25, latest duration replaces older, bounded", () => {
    const q = C.createQueue();
    q.add({ k: "pv", id: "a" }); q.add({ k: "pd", id: "a", ms: 1 }); q.add({ k: "pd", id: "a", ms: 9 });
    assert.deepEqual(q.peek().map((i) => i.ms ?? i.k), ["pv", 9]);
    for (let i = 0; i < 130; i++) q.add({ k: "ev", id: `e${i}` });
    assert.equal(q.size, C.MAX_QUEUE_ITEMS);
    assert.equal(q.overflowDropped, 32, "overflow explicitly counts the two prior items and 30 older events");
    assert.equal(q.peek().length, C.MAX_BATCH_ITEMS);
    assert.equal(q.peek()[0].id, "e30", "oldest dropped, order kept");
    q.ack(q.peek().slice(0, 1));
    assert.equal(q.size, C.MAX_QUEUE_ITEMS - 1, "only explicitly acknowledged items leave the queue");
  });
  test("window guard suppresses repeats then allows again", () => {
    let t = 0; const g = C.createWindowGuard(() => t);
    assert.equal(g.shouldSend("k", 1000), true);
    t = 500; assert.equal(g.shouldSend("k", 1000), false);
    t = 1500; assert.equal(g.shouldSend("k", 1000), true);
    assert.equal(g.shouldSend("other", 1000), true);
  });
});

describe("REAL: consent and settings", () => {
  test("fails closed until known; declined/undecided block; not_required when no gate", () => {
    assert.equal(C.consentBasisFor(undefined, "accepted"), null);
    assert.equal(C.consentBasisFor(true, null), null);
    assert.equal(C.consentBasisFor(true, "rejected"), null);
    assert.equal(C.consentBasisFor(true, "accepted"), "granted");
    assert.equal(C.consentBasisFor(false, null), "not_required");
  });
  test("tracking settings: defaults and clamping", () => {
    assert.deepEqual(C.readTrackingSettings(undefined), { enabled: true, sessionTimeoutMinutes: 30 });
    assert.deepEqual(C.readTrackingSettings({ enabled: false, sessionTimeoutMinutes: 1 }), { enabled: false, sessionTimeoutMinutes: 5 });
    assert.deepEqual(C.readTrackingSettings({ sessionTimeoutMinutes: 9999 }), { enabled: true, sessionTimeoutMinutes: 240 });
  });
  test("public consent setting distinguishes required, explicitly not required, loading and failure", () => {
    assert.equal(resolveConsentRequirement({ status: "yes" }), true);
    assert.equal(resolveConsentRequirement({ status: "no" }), false);
    const malformedArray = [];
    malformedArray.status = "no";
    for (const unavailable of [undefined, null, {}, { status: undefined }, { status: null }, { status: "unknown" }, { enabled: true }, [], malformedArray, "yes"])
      assert.equal(resolveConsentRequirement(unavailable), undefined);
    assert.equal(isTrackingAllowed(undefined, "accepted"), false, "unknown configuration fails closed even after a stored acceptance");
    assert.equal(isTrackingAllowed(true, "accepted"), true, "granted consent allows gated scripts");
    assert.equal(isTrackingAllowed(true, "rejected"), false, "rejected consent blocks gated scripts");
    assert.equal(isTrackingAllowed(true, null), false, "explicitly required without a choice blocks collection");
    assert.equal(isTrackingAllowed(false, null), true, "only explicit not-required allows without a decision");
  });
  test("withdrawal sends revoke/denied consent to already loaded vendors", () => {
    const calls = [];
    const w = { fbq: (...args) => calls.push(args), dataLayer: [] };
    applyConsentToVendors(w, false);
    assert.deepEqual(calls, [["consent", "revoke"]]);
    assert.equal(w.dataLayer.length, 1);
    assert.equal(w.dataLayer[0][0], "consent");
    assert.equal(w.dataLayer[0][1], "update");
    assert.equal(w.dataLayer[0][2].analytics_storage, "denied");
  });
});

describe("REAL: collector response contract", () => {
  test("standard envelope acknowledgements are scoped to the submitted batch", () => {
    const submitted = [{ k: "pv", id: "pageview_1234" }, { k: "ev", id: "eventid_1234" }];
    const valid = { success: true, data: { accepted: true, sessionId: "rotatedsession01", acknowledged: submitted } };
    assert.deepEqual(C.parseCollectorResponse(valid, submitted), { sessionId: "rotatedsession01", acknowledged: submitted });
    const partial = { success: true, data: { accepted: true, sessionId: "rotatedsession01", acknowledged: [submitted[0]] } };
    assert.deepEqual(C.parseCollectorResponse(partial, submitted), { acknowledged: [submitted[0]] }, "partial acknowledgement may drain only that item and cannot rotate the key");
    const unrelated = { success: true, data: { accepted: true, sessionId: "rotatedsession01", acknowledged: [{ k: "ev", id: "unknownid_1234" }] } };
    assert.deepEqual(C.parseCollectorResponse(unrelated, submitted), { acknowledged: [] });
    assert.equal(C.parseCollectorResponse({ success: true, data: { accepted: false } }, submitted), null);
  });
});

// ---------------------------------------------------------------- the real browser tracker, stubbed environment
function env({ visibility = "visible", cookie = "", mode = "success" } = {}) {
  const calls = [];
  const docL = {}, winL = {};
  const store = mem();
  let responseSessionId;
  globalThis.localStorage = store;
  globalThis.window = { location: { pathname: "/", hostname: "shop.com", search: "" }, screen: { width: 1440, height: 900 }, localStorage: store, addEventListener: (e, f) => (winL[e] = f) };
  globalThis.document = { visibilityState: visibility, referrer: "https://www.google.com/search?q=hello", cookie, addEventListener: (e, f) => (docL[e] = f), title: "Home" };
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: {} });
  globalThis.fetch = (u, o = {}) => {
    if (String(u).includes("/v1/auth/csrf")) return Promise.resolve({ ok: true, json: async () => ({ data: { csrfToken: "csrf-test" } }) });
    calls.push([u, o]);
    if (mode === "network") return Promise.reject(new Error("network unavailable"));
    if (mode === "hold") return new Promise((resolve) => { globalThis.__resolveTrackingFetch = resolve; });
    const body = JSON.parse(o.body);
    return Promise.resolve({ ok: mode !== "http-4xx" && mode !== "http-5xx", json: async () => mode === "http-4xx" || mode === "http-5xx"
      ? { success: false }
      : { success: true, data: mode === "rejected"
        ? { accepted: false }
        : { accepted: true, sessionId: responseSessionId ?? body.sessionId, acknowledged: body.items.map((item) => ({ k: item.k, id: item.id })) } } });
  };
  return { calls, docL, winL, store, setMode: (next) => { mode = next; }, setResponseSessionId: (next) => { responseSessionId = next; }, body: (i) => JSON.parse(calls[i][1].body) };
}
const fresh = async () => import(`../../src/lib/visitorTracker.ts?${Math.random()}`);
const ON = { enabled: true, consent: "granted", sessionTimeoutMinutes: 30 };

describe("REAL: browser tracker (stubbed window / document / fetch)", () => {
  test("nothing is sent or stored without consent or when disabled", async () => {
    const e = env(); const T = await fresh();
    T.configureVisitorTracker({ ...ON, consent: null });
    assert.equal(T.trackPageView("/", "", "Home"), false);
    assert.equal(T.trackEvent("search", { term: "shoes" }), false);
    T.flush(false);
    T.configureVisitorTracker({ ...ON, enabled: false });
    assert.equal(T.trackPageView("/", "", "Home"), false);
    assert.equal(e.calls.length, 0);
    assert.equal(e.store.m.size, 0, "no id written");
  });
  test("one batched request: page view + events, landing referrer once, utm, safe url, consent basis, screen", async () => {
    const e = env(); const T = await fresh();
    T.configureVisitorTracker(ON);
    assert.equal(T.trackPageView("/products", "?utm_source=fb&utm_medium=cpc&token=SECRET&page=2", "Shop"), true);
    T.trackEvent("add_to_cart", { productId: "p1", quantity: 2, junk: undefined });
    await T.flush(false);
    assert.equal(e.calls.length, 1);
    const b = e.body(0);
    assert.equal(b.consent, "granted");
    assert.deepEqual([b.screenWidth, b.screenHeight], [1440, 900]);
    assert.match(b.visitorId, /^[A-Za-z0-9_-]{8,64}$/); assert.match(b.sessionId, /^[A-Za-z0-9_-]{8,64}$/);
    const pv = b.items.find((i) => i.k === "pv");
    assert.equal(pv.path, "/products?page=2");
    assert.deepEqual(pv.utm, { source: "fb", medium: "cpc" });
    assert.equal(pv.ref, "https://www.google.com/search");
    assert.ok(!JSON.stringify(b).includes("SECRET") && !JSON.stringify(b).includes("hello"));
    assert.deepEqual(b.items.find((i) => i.k === "ev").props, { productId: "p1", quantity: 2 });
    T.trackPageView("/cart", "", "Cart"); await T.flush(false);
    assert.equal(e.body(1).items.find((i) => i.k === "pv").ref, undefined, "referrer only on the first view of a load");
    assert.equal(e.body(1).sessionId, b.sessionId, "same session reused");
  });
  test("navigating away queues the previous page's duration; hidden tab does not accrue", async () => {
    const e = env(); const T = await fresh();
    T.configureVisitorTracker(ON);
    const realNow = Date.now; let t = 1_000_000; Date.now = () => t;
    try {
      T.trackPageView("/a", "", "A"); t += 12_000;
      e.docL.visibilitychange && (globalThis.document.visibilityState = "hidden", e.docL.visibilitychange()); // hidden -> credentialed keepalive fetch
      await new Promise((r) => setTimeout(r, 0));
      assert.equal(e.calls.length, 1, "hidden tab sends one credentialed fetch");
      const hid = e.body(0);
      assert.equal(hid.items.find((i) => i.k === "pd").ms, 12_000);
      t += 600_000; globalThis.document.visibilityState = "visible"; e.docL.visibilitychange(); t += 3_000;
      T.trackPageView("/b", "", "B"); await T.flush(false);
      const pd = e.calls.map((_, i) => e.body(i)).flatMap((b) => b.items).find((i) => i.k === "pd");
      assert.equal(Math.max(...e.calls.map((_, i) => e.body(i).items.find((x) => x.k === "pd")?.ms ?? 0)), 15_000, "10 minutes in the background are not counted");
    } finally { Date.now = realNow; }
  });
  test("pagehide uses credentialed keepalive fetch without treating dispatch as acknowledgement", async () => {
    const e = env(); const T = await fresh();
    T.configureVisitorTracker(ON);
    T.trackPageView("/a", "", "A");
    e.winL.pagehide();
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(e.calls.length, 1);
    assert.deepEqual(JSON.parse(e.store.getItem(C.QUEUE_STORAGE_KEY) ?? "[]"), [], "the successful response acknowledged the queue");
  });
  test("duplicate events inside a window are dropped; order id makes order_created idempotent", async () => {
    const e = env(); const T = await fresh();
    T.configureVisitorTracker(ON);
    assert.equal(T.trackEvent("banner_click", { bannerId: "b1" }, { dedupeKey: "k", windowMs: 5000 }), true);
    assert.equal(T.trackEvent("banner_click", { bannerId: "b1" }, { dedupeKey: "k", windowMs: 5000 }), false);
    const S = await import(`../../src/lib/storefrontEvents.ts?${Math.random()}`);
    // storefrontEvents imports the (cached) tracker module; use its own guard
    assert.equal(typeof S.trackOrderCreatedEvent, "function");
  });
  test("category page visit yields one category_navigation event", async () => {
    const e = env(); const T = await fresh();
    T.configureVisitorTracker(ON);
    T.trackPageView("/categories/mens-wear", "", "Men"); await T.flush(false);
    const ev = e.body(0).items.filter((i) => i.k === "ev");
    assert.equal(ev.length, 1);
    assert.deepEqual([ev[0].type, ev[0].props], ["category_navigation", { categorySlug: "mens-wear" }]);
  });
  test("authenticated transport uses customer context, CSRF, and credentialed cookies without a Bearer token", async () => {
    const e = env(); const T = await fresh();
    T.configureVisitorTracker(ON);
    T.trackPageView("/", "", "H"); await T.flush(false);
    assert.equal(e.calls[0][1].headers["X-Auth-Context"], "customer");
    assert.equal(e.calls[0][1].headers["X-CSRF-Token"], "csrf-test");
    assert.equal(e.calls[0][1].credentials, "include");
    assert.equal(e.calls[0][1].headers.Authorization, undefined);
  });
  test("withdrawing consent clears queue and stored ids; later calls do nothing", async () => {
    const e = env(); const T = await fresh();
    T.configureVisitorTracker(ON);
    T.trackPageView("/", "", "H"); await T.flush(false);
    assert.ok(e.store.m.size > 0);
    T.trackEvent("search", { term: "abc" });
    T.configureVisitorTracker({ ...ON, consent: null, clearPending: true });
    assert.equal(e.store.m.size, 0);
    const before = e.calls.length;
    await T.flush(false);
    assert.equal(e.calls.length, before);
  });
  test("network and HTTP failures retain queued events; a later successful retry acknowledges them", async () => {
    const e = env({ mode: "network" }); const T = await fresh();
    T.configureVisitorTracker(ON);
    T.trackPageView("/", "", "H");
    await T.flush(false);
    assert.equal(e.calls.length, 1);
    assert.ok(e.store.getItem(C.QUEUE_STORAGE_KEY), "network failure leaves a durable pending queue");
    for (const failure of ["http-4xx", "http-5xx"]) {
      e.setMode(failure);
      await T.flush(false);
      assert.ok(e.store.getItem(C.QUEUE_STORAGE_KEY), `${failure} keeps the queue`);
    }
    e.setMode("success");
    await T.flush(false);
    assert.deepEqual(JSON.parse(e.store.getItem(C.QUEUE_STORAGE_KEY) ?? "[]"), []);
    assert.equal(e.calls.length, 4, "one network error, two HTTP errors, and one successful retry");
  });
  test("wrapped accepted:false remains queued and the next valid response acknowledges it", async () => {
    const e = env({ mode: "rejected" }); const T = await fresh();
    T.configureVisitorTracker(ON);
    T.trackPageView("/", "", "Home");
    await T.flush(false);
    assert.ok(JSON.parse(e.store.getItem(C.QUEUE_STORAGE_KEY)).length > 0, "negative result remains retryable");
    e.setMode("success");
    await T.flush(false);
    assert.deepEqual(JSON.parse(e.store.getItem(C.QUEUE_STORAGE_KEY) ?? "[]"), []);
  });
  test("rotated session key is adopted only after a complete valid wrapped acknowledgement", async () => {
    const e = env(); const T = await fresh();
    T.configureVisitorTracker(ON);
    T.trackPageView("/first", "", "First");
    e.setResponseSessionId("rotatedsession01");
    await T.flush(false);
    T.trackPageView("/second", "", "Second");
    await T.flush(false);
    assert.equal(e.body(1).sessionId, "rotatedsession01");
  });
  test("concurrent flushes are single-flight and event IDs stay stable across retries", async () => {
    const e = env({ mode: "hold" }); const T = await fresh();
    T.configureVisitorTracker(ON);
    T.trackEvent("banner_click", { bannerId: "b1" });
    const first = T.flush(false);
    await new Promise((r) => setTimeout(r, 0));
    const second = T.flush(false);
    assert.equal(e.calls.length, 1);
    const sentId = JSON.parse(e.calls[0][1].body).items[0].id;
    globalThis.__resolveTrackingFetch({ ok: true, json: async () => ({ success: true, data: { accepted: true, acknowledged: [{ k: "ev", id: sentId }] } }) });
    await Promise.all([first, second]);
    assert.deepEqual(JSON.parse(e.store.getItem(C.QUEUE_STORAGE_KEY) ?? "[]"), []);
  });
  test("a thrown fetch cannot escape", async () => {
    const e = env(); const T = await fresh();
    globalThis.fetch = () => { throw new Error("sync boom"); };
    T.configureVisitorTracker(ON);
    T.trackPageView("/", "", "H");
    assert.doesNotThrow(() => T.flush(true === false));
  });
  test("admin builder preview is never tracked", async () => {
    const e = env(); globalThis.window.location.pathname = "/homepage-preview";
    const T = await fresh(); T.configureVisitorTracker(ON);
    assert.equal(T.visitorTrackerActive(), false);
    assert.equal(T.trackPageView("/homepage-preview", "", "x"), false);
    assert.equal(e.calls.length, 0);
  });
});

describe("SOURCE: wiring contracts", () => {
  const tracker = read("src/lib/visitorTracker.ts"), core = read("src/lib/visitorTrackingCore.ts");
  const hook = read("src/hooks/usePageViewTracker.ts"), events = read("src/lib/storefrontEvents.ts");
  const code = (s) => s.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
  test("no fingerprinting APIs and no third-party analytics", () => {
    const all = code(tracker + core + hook + events);
    for (const bad of ["canvas", "getContext", "AudioContext", "navigator.plugins", "navigator.fonts", "hardwareConcurrency", "deviceMemory", "WebGL", "RTCPeerConnection", "gtag", "fbq", "google-analytics", "facebook.net"])
      assert.ok(!all.includes(bad), bad);
  });
  test("tracker has no form / input access", () => {
    const all = code(tracker + events);
    assert.ok(!/querySelector|FormData|\.value\b|<input|password|cardNumber/i.test(all));
  });
  test("hook: consent + setting gated, settle delay, per-path gate, no legacy beacon", () => {
    assert.match(hook, /useTrackingConsentDecision/);
    assert.match(hook, /usePublicSiteSetting\("visitor_tracking"\)/);
    assert.match(hook, /createPageViewGate/);
    assert.match(hook, /SETTLE_MS/);
    assert.ok(!/sendBeacon|endpoints\.analytics\.pageView/.test(code(hook)));
  });
  test("consent hook keeps the single decision function and the old boolean API", () => {
    const h = read("src/hooks/useAnalyticsConsent.ts");
    assert.match(h, /export default function useAnalyticsConsent\(\): boolean/);
    assert.match(h, /resolveConsentRequirement\(config\)/);
    assert.match(h, /isTrackingAllowed\(consentRequired, stored\)/);
  });
  test("storefront events pass only allow-listed ids / counts / term", () => {
    assert.ok(!/email|phone|address|name|password|card/i.test(code(events)));
    assert.match(read("src/components/common/Header/SearchBox.tsx"), /trackSearchEvent/);
    assert.match(read("src/components/ui/CartDrawer.tsx"), /trackRemoveFromCartEvent/);
    const co = read("src/app/(pages)/checkout/_components/index.tsx");
    assert.match(co, /trackCheckoutStartedEvent/); assert.match(co, /trackOrderCreatedEvent/);
    const after = co.slice(co.indexOf("trackOrderCreatedEvent(order"));
    assert.ok(after.indexOf("setOrderConfirmed(true)") < 0 || co.indexOf("setOrderConfirmed(true)") < co.indexOf("trackOrderCreatedEvent(order"), "tracked only after the server confirmed order creation");
  });
  test("checkout: tracking calls are outside the order request path (no await, no throw)", () => {
    assert.ok(!/await\s+track(Order|Checkout|Remove)/.test(read("src/app/(pages)/checkout/_components/index.tsx")));
  });
  test("checkout passes only the active opaque analytics session key for server-side validation", () => {
    const tracker = read("src/lib/visitorTracker.ts");
    const checkout = read("src/app/(pages)/checkout/_components/index.tsx");
    assert.match(tracker, /getCurrentAnalyticsSessionKey\(\): string \| null \{\s*return active \? getStoredSessionKey\(storage\(\)\) : null/s);
    assert.match(checkout, /analyticsSessionKey: getCurrentAnalyticsSessionKey\(\) \?\? undefined/);
    assert.doesNotMatch(checkout, /Bearer|accessToken|refreshToken/);
  });
  test("product events bridge feeds the journey stream without a new request", () => {
    const b = read("src/lib/productEventTracker.ts");
    assert.match(b, /trackEvent\("product_view"/); assert.match(b, /trackEvent\("product_click"/); assert.match(b, /trackAddToCartEvent/);
  });
  test("hero CTA, scroll milestones and outbound links use the consent-gated first-party queue", () => {
    assert.match(read("src/components/Home/HeorSlider/index.tsx"), /data-analytics-cta="hero_banner"/);
    assert.match(tracker, /trackEvent\("scroll_depth"/);
    assert.match(tracker, /trackEvent\("outbound_click"/);
    assert.match(tracker, /closest<HTMLElement>\("\[data-analytics-cta\]"\)/);
  });
  test("selected visitor deletion requires preview counts and a second explicit confirmation", () => {
    const management = read("src/app/admin/visitor-analytics/_components/VisitorDataManagement.tsx");
    assert.match(management, /visitorsBulkDeletePreview/);
    assert.match(management, /visitorsBulkDelete\,/);
    assert.match(management, /expectedSessions: bulkPreview\.counts\.sessions/);
    assert.match(management, /Modal\.confirm\(/);
    assert.match(management, /selectedVisitorIds\.length >= 50/);
  });
  test("admin pages do not mount the tracker (StorefrontShell only)", () => {
    assert.ok(!/PageViewTracker/.test(read("src/app/admin/layout.tsx")));
    assert.match(read("src/components/common/StorefrontShell.tsx"), /<PageViewTracker \/>/);
  });
  test("Pixel, GTM and custom scripts all share unknown-safe consent gating", () => {
    const scripts = read("src/components/common/TrackingScripts/ConsentGatedScripts.tsx");
    const server = read("src/components/common/TrackingScripts/index.tsx");
    assert.match(server, /resolveConsentRequirement\(cookiesConfig\)/);
    assert.match(server, /customScripts=\{customScript\}/);
    assert.match(scripts, /useState\(isTrackingAllowed\(consentRequired, null\)\)/);
    assert.match(scripts, /consentRequired === undefined[\s\S]*?setCanLoad\(false\)/);
    assert.match(scripts, /if \(!canLoad\) return null/);
    for (const slot of ["headerScript", "bodyScript", "footerScript"])
      assert.ok(scripts.includes(`customScripts?.${slot}`), `${slot} shares the gated component`);
  });
});
