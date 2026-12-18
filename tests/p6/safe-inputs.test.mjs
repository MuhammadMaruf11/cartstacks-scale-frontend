// Run with: node --experimental-strip-types --test tests/p6/safe-inputs.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { safeCssColor } from "../../src/lib/safeCssColor.ts";
import { extractGoogleMapEmbedSrc } from "../../src/lib/googleMapEmbed.ts";
import { safeCallbackUrl } from "../../src/lib/safeRedirect.ts";

test("safeCssColor accepts real colours", () => {
  for (const v of ["#fff", "#FF5733", "#ff573380", "rgb(1, 2, 3)", "hsl(120 50% 50% / 0.5)", "tomato"])
    assert.equal(safeCssColor(v), v);
});
test("safeCssColor rejects style-breakout payloads", () => {
  for (const v of ["red;} </style><script>alert(1)</script>", "url(javascript:x)", "red; background:url(x)", "}", "", null, 5, "a".repeat(80)])
    assert.equal(safeCssColor(v), null);
});
test("map embed: extracts a valid Google Maps src", () => {
  const html = '<iframe src="https://www.google.com/maps/embed?pb=!1m18&amp;x=1" width="600"></iframe>';
  assert.equal(extractGoogleMapEmbedSrc(html), "https://www.google.com/maps/embed?pb=!1m18&x=1");
});
test("map embed: rejects scripts, other hosts, http and junk", () => {
  assert.equal(extractGoogleMapEmbedSrc("<script>alert(1)</script>"), null);
  assert.equal(extractGoogleMapEmbedSrc('<iframe src="https://evil.com/maps/embed"></iframe>'), null);
  assert.equal(extractGoogleMapEmbedSrc('<iframe src="http://www.google.com/maps/embed"></iframe>'), null);
  assert.equal(extractGoogleMapEmbedSrc('<iframe src="https://www.google.com.evil.com/maps"></iframe>'), null);
  assert.equal(extractGoogleMapEmbedSrc('<iframe src="javascript:alert(1)"></iframe>'), null);
  assert.equal(extractGoogleMapEmbedSrc(undefined), null);
});
test("safeCallbackUrl blocks open redirects (regression)", () => {
  assert.equal(safeCallbackUrl("/account/orders"), "/account/orders");
  for (const v of ["//evil.com", "https://evil.com", "/\\evil.com", "javascript:alert(1)"])
    assert.equal(safeCallbackUrl(v), "/account");
});
