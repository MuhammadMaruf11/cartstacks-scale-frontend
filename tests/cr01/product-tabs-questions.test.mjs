// Run with: node --test tests/cr01/product-tabs-questions.test.mjs   (Node 22+: types are stripped natively)
// Client Review Mini Phase 01: Shipping & Returns policy selection, tab model, ask-form validation, and wiring.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pickShippingReturns, htmlHasText, normalizePolicyKey, toPolicyArray } from "../../src/lib/productPolicies.ts";
import { PRODUCT_TABS, tabFromHash, nextTabIndex } from "../../src/lib/productTabs.ts";
import { defaultAskerName, validateAskForm } from "../../src/lib/askerName.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const P = (type, content) => ({ type, content });

// ------------------------------------------------------------------------------- shipping & returns content
test("policy: `shipping-returns` wins and is shown alone", () => {
  const r = pickShippingReturns([P("refund", "<p>R</p>"), P("shipping", "<p>S</p>"), P("shipping-returns", "<p>BOTH</p>")]);
  assert.deepEqual(r, { mode: "combined", html: "<p>BOTH</p>" });
});

test("policy: without it, shipping and refund are shown separately; refund links to /refund", () => {
  const r = pickShippingReturns([P("refund", "<p>R</p>"), P("shipping", "<p>S</p>"), P("terms", "<p>T</p>")]);
  assert.deepEqual(r, { mode: "split", shippingHtml: "<p>S</p>", returnsHtml: "<p>R</p>", hasRefundPage: true });
});

test("policy: only one of them is fine; terms/privacy are never used", () => {
  assert.deepEqual(pickShippingReturns([P("refund", "<p>R</p>")]), { mode: "split", shippingHtml: null, returnsHtml: "<p>R</p>", hasRefundPage: true });
  assert.deepEqual(pickShippingReturns([P("shipping", "<p>S</p>")]), { mode: "split", shippingHtml: "<p>S</p>", returnsHtml: null, hasRefundPage: false });
  assert.deepEqual(pickShippingReturns([P("terms", "<p>T</p>"), P("privacy", "<p>P</p>")]), { mode: "none" });
});

test("policy: the admin's free-text key is matched forgivingly", () => {
  assert.equal(normalizePolicyKey("  Shipping_Returns "), "shipping-returns");
  assert.equal(pickShippingReturns([P("Shipping Returns", "<p>X</p>")]).mode, "combined");
});

test("policy: an empty rich-text save does not count as published; nothing is invented", () => {
  assert.equal(htmlHasText("<p><br></p>"), false);
  assert.equal(htmlHasText("<p>&nbsp;</p>"), false);
  assert.equal(htmlHasText("<p>Free delivery</p>"), true);
  assert.equal(htmlHasText('<p><img src="a.png"></p>'), true);
  assert.deepEqual(pickShippingReturns([P("shipping-returns", "<p><br></p>")]), { mode: "none" });
  assert.deepEqual(pickShippingReturns([]), { mode: "none" });
});

test("policy: a failed load is 'unavailable', never 'nothing published'", () => {
  assert.deepEqual(pickShippingReturns(null), { mode: "unavailable" });
  assert.deepEqual(pickShippingReturns(undefined), { mode: "unavailable" });
  assert.deepEqual(pickShippingReturns({ foo: 1 }), { mode: "unavailable" });
});

test("policy: accepts the response shapes the API/proxy can produce", () => {
  const list = [P("refund", "<p>R</p>")];
  for (const raw of [list, { data: list }, { data: { data: list } }]) assert.equal(toPolicyArray(raw)?.length, 1);
});

// ------------------------------------------------------------------------------- tabs
test("tabs: the five tabs, existing ones kept, shipping added, in a sensible order", () => {
  assert.deepEqual(PRODUCT_TABS.map((t) => t.label), [
    "Description & Details", "Shipping & Returns Policy", "FAQ & Specifications", "Customer Questions", "Customer Reviews",
  ]);
  assert.equal(new Set(PRODUCT_TABS.map((t) => t.id)).size, 5);
});

test("tabs: hash deep links", () => {
  assert.equal(tabFromHash("#questions"), "questions");
  assert.equal(tabFromHash("#Shipping"), "shipping");
  assert.equal(tabFromHash("#nope"), null);
  assert.equal(tabFromHash(""), null);
  assert.equal(tabFromHash(undefined), null);
});

test("tabs: keyboard model wraps and supports Home/End", () => {
  assert.equal(nextTabIndex("ArrowRight", 4, 5), 0);
  assert.equal(nextTabIndex("ArrowLeft", 0, 5), 4);
  assert.equal(nextTabIndex("Home", 3, 5), 0);
  assert.equal(nextTabIndex("End", 1, 5), 4);
  assert.equal(nextTabIndex("Enter", 1, 5), null);
});

// ------------------------------------------------------------------------------- ask form
test("ask form: validation mirrors the server rules", () => {
  const ok = { question: "Is this jacket waterproof?", name: "Rahim K." };
  assert.deepEqual(validateAskForm(ok), {});
  assert.ok(validateAskForm({ ...ok, question: "short" }).question);
  assert.ok(validateAskForm({ ...ok, question: "x".repeat(501) }).question);
  assert.ok(validateAskForm({ ...ok, name: "R" }).name);
  assert.ok(validateAskForm({ ...ok, name: "Bikubuy  Team" }).name, "must not impersonate the shop");
  assert.ok(validateAskForm({ ...ok, email: "not-an-email" }).email);
  assert.deepEqual(validateAskForm({ ...ok, email: "" }), {}, "email stays optional (guests)");
  assert.deepEqual(validateAskForm({ ...ok, email: "a@b.co" }), {});
});

test("ask form: signed-in display name is short like reviews", () => {
  assert.equal(defaultAskerName("Rahim Khan"), "Rahim K.");
  assert.equal(defaultAskerName("Nusrat"), "Nusrat");
  assert.equal(defaultAskerName(""), "");
  assert.equal(defaultAskerName(undefined), "");
});

// ------------------------------------------------------------------------------- wiring
test("wiring: product page has the tabs, passes policies from page.tsx, JSON-LD unchanged", () => {
  const tabs = read("src/app/(pages)/products/[slug]/_components/ProductTabs.tsx");
  assert.match(tabs, /role="tablist"/);
  assert.match(tabs, /role: "tabpanel"/);
  assert.match(tabs, /aria-selected=\{on\}/);
  assert.match(tabs, /source="ADMIN_FAQ"[\s\S]*showAskForm=\{false\}/, "FAQ tab: official FAQ only, no ask form");
  assert.match(tabs, /source="CUSTOMER"/, "Customer Questions tab: customer questions only, with the form");
  assert.match(tabs, /<ProductReviews/);
  const idx = read("src/app/(pages)/products/[slug]/_components/index.tsx");
  assert.match(idx, /<ProductTabs product=\{product\} shippingReturns=\{shippingReturns\}/);
  const page = read("src/app/(pages)/products/[slug]/page.tsx");
  assert.match(page, /getPolicyByType\(\)/);
  assert.match(page, /pickShippingReturns\(policies\)/);
  assert.match(page, /getPublicQA\(\{ productId: product\.id \}\)/, "JSON-LD input must stay exactly as before (no source filter)");
  assert.match(page, /<JsonLd data=\{faqJsonLd\(qa\)\} \/>/);
});

test("wiring: other QuestionsSection users (category page, general FAQ page) keep working unchanged", () => {
  assert.match(read("src/app/(pages)/categories/[slug]/page.tsx"), /<QuestionsSection target=\{\{ categoryId: category\.id \}\} heading="Questions about this category" \/>/);
  assert.match(read("src/app/(pages)/queries/_components/index.tsx"), /<QuestionsSection target=\{\{\}\} heading="Ask us a question" \/>/);
  const qs = read("src/components/common/QuestionsSection.tsx");
  assert.match(qs, /source = undefined|source,\n/, "source is optional");
  assert.match(qs, /showAskForm = true/);
});

test("wiring: questions are labelled by source and the form keeps guest submission + honeypot", () => {
  const qs = read("src/components/common/QuestionsSection.tsx");
  assert.match(qs, /Official FAQ/);
  assert.match(qs, /Customer question/);
  assert.match(qs, /You can ask as a guest/);
  assert.match(qs, /honeypot/);
  assert.match(qs, /useId\(\)/, "ids must be unique when two sections are mounted");
  const hook = read("src/hooks/useQuestions.ts");
  assert.match(hook, /\.\.\.\(source \? \{ source \} : \{\}\)/);
});

test("wiring: admin manager shows and filters by source; policy form explains the key", () => {
  const m = read("src/components/admin/QuestionsManager.tsx");
  assert.match(m, /r\.source === "ADMIN_FAQ" \? "Official FAQ" : "Customer"/);
  assert.match(m, /options=\{\[\{ value: "ADMIN_FAQ"/);
  assert.doesNotMatch(m, /promote/i, "no promote-to-FAQ feature");
  assert.match(read("src/app/admin/settings/(page-settings)/policy-setup/_components/PolicyForm.tsx"), /shipping-returns/);
});
