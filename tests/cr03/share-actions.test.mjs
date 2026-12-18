// Run with: node --test tests/cr03/share-actions.test.mjs
// Client Review Mini Phase 03: Copy link + Share on the product page — URL choice, clipboard, native share, fallbacks, wiring.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  resolveProductShareUrl, copyText, shareLink, canNativeShare, legacyCopyWithDocument,
} from "../../src/lib/shareActions.ts";
import { validCanonicalOverride } from "../../src/lib/seoPolicy.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const URL1 = "https://shop.example.com/products/blue-jacket";
const DATA = { title: "Blue Jacket", text: "Blue Jacket", url: URL1 };
const abort = () => Object.assign(new Error("closed"), { name: "AbortError" });
const named = (name) => Object.assign(new Error(name), { name });

/** A fake browser: records every clipboard / share / legacy call. */
function fake({ clipboard = "ok", share = "ok", canShare, legacy = "ok" } = {}) {
  const calls = { clip: [], share: [], legacy: [] };
  const nav = {};
  if (clipboard !== "none") nav.clipboard = { writeText: async (t) => { calls.clip.push(t); if (clipboard === "reject") throw named("NotAllowedError"); } };
  if (share !== "none") nav.share = async (d) => { calls.share.push(d); if (share === "abort") throw abort(); if (share === "reject") throw named("NotAllowedError"); };
  if (canShare !== undefined) nav.canShare = () => canShare;
  const legacyCopy = legacy === "none" ? undefined : (t) => { calls.legacy.push(t); if (legacy === "throw") throw new Error("x"); return legacy === "ok"; };
  return { env: { nav, legacyCopy }, calls };
}

// ------------------------------------------------------------------ which URL
test("URL: the server's canonical wins and is returned EXACTLY", () => {
  assert.equal(resolveProductShareUrl({ canonical: URL1, slug: "other", origin: "https://x.test" }), URL1);
  assert.equal(resolveProductShareUrl({ canonical: "  " + URL1 + " ", slug: "s", origin: "https://x.test" }), URL1);
});

test("URL: without a canonical, own origin + the clean product path (no query / hash)", () => {
  assert.equal(resolveProductShareUrl({ canonical: undefined, slug: "blue-jacket", origin: "https://shop.example.com/" }), URL1);
  assert.equal(resolveProductShareUrl({ canonical: "", slug: "blue-jacket", origin: "http://localhost:3000" }), "http://localhost:3000/products/blue-jacket");
});

test("URL: never a non-http canonical, never a guess when data is missing", () => {
  assert.equal(resolveProductShareUrl({ canonical: "javascript:alert(1)", slug: "s", origin: "https://x.test" }), "https://x.test/products/s");
  assert.equal(resolveProductShareUrl({ canonical: null, slug: "", origin: "https://x.test" }), null);
  assert.equal(resolveProductShareUrl({ canonical: null, slug: "s", origin: "" }), null);
  assert.equal(resolveProductShareUrl({ canonical: null, slug: "s", origin: "ftp://x.test" }), null);
});

test("URL: the page computes it with the SAME rule as <link rel=canonical> (admin override validated, else clean slug URL)", () => {
  const page = read("src/app/(pages)/products/[slug]/page.tsx");
  const seo = read("src/lib/catalogSeo.ts");
  assert.match(page, /validCanonicalOverride\(product\.canonicalUrl, siteConfig\.siteUrl\) \?\? absoluteUrl\(`\/products\/\$\{product\.slug\}`\)/);
  assert.match(seo, /canonicalPath: `\/products\/\$\{product\.slug\}`/);
  assert.match(seo, /canonicalOverride: product\.canonicalUrl/);
  // the validator the page relies on only lets a same-site address through
  assert.equal(validCanonicalOverride("https://evil.test/products/x", "https://shop.example.com"), undefined);
  assert.equal(validCanonicalOverride(URL1, "https://shop.example.com"), URL1);
});

// ------------------------------------------------------------------ copy
test("copy: uses the Clipboard API with the exact text", async () => {
  const { env, calls } = fake();
  assert.equal(await copyText(URL1, env), "copied");
  assert.deepEqual(calls.clip, [URL1]);
  assert.equal(calls.legacy.length, 0);
});

test("copy: Clipboard API refuses (permission / insecure page) -> legacy copy works", async () => {
  const { env, calls } = fake({ clipboard: "reject" });
  assert.equal(await copyText(URL1, env), "copied");
  assert.deepEqual(calls.legacy, [URL1]);
});

test("copy: no Clipboard API at all -> legacy copy", async () => {
  const { env, calls } = fake({ clipboard: "none" });
  assert.equal(await copyText(URL1, env), "copied");
  assert.deepEqual(calls.legacy, [URL1]);
});

test("copy: everything fails -> 'failed' (so the UI can show the error), never a throw", async () => {
  assert.equal(await copyText(URL1, fake({ clipboard: "reject", legacy: "fail" }).env), "failed");
  assert.equal(await copyText(URL1, fake({ clipboard: "none", legacy: "throw" }).env), "failed");
  assert.equal(await copyText(URL1, fake({ clipboard: "none", legacy: "none" }).env), "failed");
});

// ------------------------------------------------------------------ native share
test("share: native share sheet is used when supported, with title/text/url, and nothing is copied", async () => {
  const { env, calls } = fake();
  assert.equal(await shareLink(DATA, env), "shared");
  assert.deepEqual(calls.share, [DATA]);
  assert.equal(calls.clip.length + calls.legacy.length, 0);
});

test("share: navigator.share is called synchronously from the click (user-gesture rule)", () => {
  const { env, calls } = fake();
  const p = shareLink(DATA, env); // NOT awaited yet
  assert.equal(calls.share.length, 1, "share() must run before the first await");
  return p;
});

test("share: the visitor closing the sheet is 'cancelled': no error, no fallback copy", async () => {
  const { env, calls } = fake({ share: "abort" });
  assert.equal(await shareLink(DATA, env), "cancelled");
  assert.equal(calls.clip.length + calls.legacy.length, 0);
});

test("share: a real share failure still gives the visitor the link (copied)", async () => {
  const { env, calls } = fake({ share: "reject" });
  assert.equal(await shareLink(DATA, env), "copied");
  assert.deepEqual(calls.clip, [URL1]);
});

test("share: browser says it can not share this data -> copy fallback, share() never called", async () => {
  const { env, calls } = fake({ canShare: false });
  assert.equal(await shareLink(DATA, env), "copied");
  assert.equal(calls.share.length, 0);
  assert.deepEqual(calls.clip, [URL1]);
});

test("share: unsupported browser (no Web Share) -> copies the link; if that fails too -> 'failed'", async () => {
  const a = fake({ share: "none" });
  assert.equal(await shareLink(DATA, a.env), "copied");
  assert.deepEqual(a.calls.clip, [URL1]);
  const b = fake({ share: "none", clipboard: "none", legacy: "fail" });
  assert.equal(await shareLink(DATA, b.env), "failed");
});

test("share: canNativeShare handles missing / throwing canShare", () => {
  assert.equal(canNativeShare(DATA, {}), false);
  assert.equal(canNativeShare(DATA, { share: async () => {} }), true);
  assert.equal(canNativeShare(DATA, { share: async () => {}, canShare: () => { throw new Error("x"); } }), false);
});

// ------------------------------------------------------------------ legacy copy (DOM)
test("legacy copy: selects a hidden readonly textarea, runs execCommand('copy'), cleans up, restores focus", () => {
  const log = [];
  const ta = { style: {}, setAttribute: (k, v) => log.push(["attr", k, v]), focus: () => log.push(["ta.focus"]), select: () => log.push(["select"]), setSelectionRange: (a, b) => log.push(["range", a, b]) };
  const prev = { focus: () => log.push(["prev.focus"]) };
  const doc = {
    createElement: (t) => { log.push(["create", t]); return ta; },
    body: { appendChild: (n) => log.push(["append", n === ta]), removeChild: (n) => log.push(["remove", n === ta]) },
    activeElement: prev,
    execCommand: (c) => { log.push(["exec", c]); return true; },
  };
  assert.equal(legacyCopyWithDocument(doc)(URL1), true);
  assert.equal(ta.value, URL1);
  assert.deepEqual(log.map((l) => l[0]), ["create", "attr", "append", "ta.focus", "select", "range", "exec", "remove", "prev.focus"]);
  assert.deepEqual(log.find((l) => l[0] === "attr"), ["attr", "readonly", ""]);
  assert.equal(ta.style.position, "fixed");
});

test("legacy copy: removes the textarea even when execCommand throws", () => {
  let removed = false;
  const ta = { style: {}, setAttribute() {}, focus() {}, select() {}, setSelectionRange() {} };
  const doc = { createElement: () => ta, body: { appendChild() {}, removeChild: () => { removed = true; } }, activeElement: null, execCommand: () => { throw new Error("no"); } };
  assert.throws(() => legacyCopyWithDocument(doc)("x"));
  assert.equal(removed, true);
});

// ------------------------------------------------------------------ UI wiring
test("UI: Copy link + Share buttons are accessible, touch-sized, and give feedback", () => {
  const src = read("src/components/common/ShareButtons/index.tsx");
  assert.match(src, /aria-label="Copy product link"/);
  assert.match(src, /aria-label="Share this product"/);
  assert.match(src, /role="group" aria-label="Share this product"/);
  assert.equal((src.match(/type="button"/g) ?? []).length >= 2, true);
  assert.match(src, /h-10 w-10[^"]*sm:h-9 sm:w-9/, "40px targets on touch screens");
  assert.match(src, /focus-visible:outline-2/);
  assert.match(src, /toast\.success\("Product link copied"/);
  assert.match(src, /toast\.error\("Couldn't copy the link/);
  assert.match(src, /result === "copied"[\s\S]*Sharing isn't available here/, "fallback says what happened");
  assert.match(src, /\{copied \? \(/);
  assert.match(src, /<FiCheck className="h-4 w-4 text-emerald-600" \/>/);
  assert.match(src, /window\.location\.origin/);
  assert.doesNotMatch(src, /window\.location\.href|location\.search|location\.hash/, "must never share the address bar");
  assert.match(src, /clearTimeout\(resetTimer\.current\)/, "timer cleaned up");
  assert.match(src, /\{share && \(/, "the actions only render when a share target is given");
});

test("UI: configured social links render safely and unconfigured placeholder icons stay hidden", () => {
  const src = read("src/components/common/ShareButtons/index.tsx");
  for (const k of ["facebook", "instagram", "twitter", "linkedin", "youtube", "reddit", "tiktok", "whatsapp", "telegram"]) {
    assert.match(src, new RegExp(`socialUrl\\("${k}"`), k);
  }
  assert.equal((src.match(/target="_blank"/g) ?? []).length, 9);
  assert.equal((src.match(/rel="noopener noreferrer"/g) ?? []).length, 9);
  assert.match(src, /socialUrl\("whatsapp", true\)/);
  assert.doesNotMatch(src, /title="(?:Comment|Camera|Robot|Shopping|Video Camera)"/, "decorative placeholders are not social links");
  assert.match(src, /configuredSocialUrl/);
  assert.match(src, /Follow Us \/ Share:/);
});

test("UI: product page passes the canonical URL, slug and name down to the buttons", () => {
  assert.match(read("src/app/(pages)/products/[slug]/page.tsx"), /<ProductDetails product=\{product\} shippingReturns=\{shippingReturns\} shareUrl=\{shareUrl\} \/>/);
  assert.match(read("src/app/(pages)/products/[slug]/_components/index.tsx"), /shareUrl=\{shareUrl\}/);
  assert.match(read("src/app/(pages)/products/[slug]/_components/ProductRight.tsx"), /<ShareButtons share=\{\{ url: shareUrl, slug: product\?\.slug, title: product\?\.name \}\} \/>/);
});
