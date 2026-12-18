// Unit tests for src/lib/analyticsConsent.ts (pure logic).
// Run from the frontend root: node --experimental-strip-types tests/p5/analyticsConsent.test.mjs
import assert from "node:assert/strict";
import { isTrackingAllowed, createPageViewGate, applyConsentToVendors, parseConsentCookie, CONSENT_COOKIE } from "../../src/lib/analyticsConsent.ts";

// No optional tracking before consent / while the setting is unknown (fail closed)
assert.equal(isTrackingAllowed(true, null), false);
assert.equal(isTrackingAllowed(undefined, "accepted"), false);
// Rejected blocks; accepted allows; banner disabled -> nothing to gate
assert.equal(isTrackingAllowed(true, "rejected"), false);
assert.equal(isTrackingAllowed(true, "accepted"), true);
assert.equal(isTrackingAllowed(false, null), true);

// Page views: blocked before consent, one per path, none after revoke, re-grant counts once
const g = createPageViewGate();
assert.equal(g.shouldSend("/", false), false);
assert.equal(g.shouldSend("/", true), true);
assert.equal(g.shouldSend("/", true), false, "strict-mode / re-render duplicate");
assert.equal(g.shouldSend("/shop", true), true);
assert.equal(g.shouldSend("/shop", false), false, "revoked");
assert.equal(g.shouldSend("/shop", true), true, "re-granted: current page once");
assert.equal(g.shouldSend("/shop", true), false);
assert.equal(g.shouldSend(null, true), false);

// Vendor revoke/grant; nothing is created if vendors never loaded
const calls = [];
const w = { fbq: (...a) => calls.push(a), dataLayer: [] };
applyConsentToVendors(w, false);
assert.deepEqual(calls[0], ["consent", "revoke"]);
assert.equal(w.dataLayer.length, 1);
assert.deepEqual(Array.from(w.dataLayer[0]).slice(0, 2), ["consent", "update"]);
assert.equal(Array.from(w.dataLayer[0])[2].analytics_storage, "denied");
applyConsentToVendors(w, true);
assert.deepEqual(calls[1], ["consent", "grant"]);
assert.equal(Array.from(w.dataLayer[1])[2].ad_storage, "granted");
const empty = {};
applyConsentToVendors(empty, false);
assert.deepEqual(empty, {}, "never creates fbq/dataLayer");

// Cookie parsing: same cookie name/values as before; only the two known values count
assert.equal(CONSENT_COOKIE, "cookie-consent");
assert.equal(parseConsentCookie("a=1; cookie-consent=accepted; b=2"), "accepted");
assert.equal(parseConsentCookie("cookie-consent=rejected"), "rejected");
assert.equal(parseConsentCookie(""), null);
assert.equal(parseConsentCookie("cookie-consent="), null);
assert.equal(parseConsentCookie("cookie-consent=maybe"), null, "tampered value = no decision");
assert.equal(parseConsentCookie("x-cookie-consent=accepted"), null, "a different cookie is not ours");

// Change of mind (the "Manage cookie preferences" flow): accepted -> rejected -> accepted
// Revoke stops first-party page views and tells vendors; re-accept resumes with the current page once.
{
  const gate = createPageViewGate();
  const calls2 = [];
  const win = { fbq: (...a) => calls2.push(a), dataLayer: [] };
  let stored = parseConsentCookie("cookie-consent=accepted");
  assert.equal(gate.shouldSend("/p", isTrackingAllowed(true, stored)), true);
  stored = parseConsentCookie("cookie-consent=rejected");
  const allowedAfterRevoke = isTrackingAllowed(true, stored);
  applyConsentToVendors(win, allowedAfterRevoke);
  assert.equal(allowedAfterRevoke, false);
  assert.deepEqual(calls2.at(-1), ["consent", "revoke"]);
  assert.equal(Array.from(win.dataLayer.at(-1))[2].analytics_storage, "denied");
  assert.equal(gate.shouldSend("/p", allowedAfterRevoke), false, "no page view after revoke");
  assert.equal(gate.shouldSend("/q", allowedAfterRevoke), false);
  stored = parseConsentCookie("cookie-consent=accepted");
  applyConsentToVendors(win, isTrackingAllowed(true, stored));
  assert.deepEqual(calls2.at(-1), ["consent", "grant"]);
  assert.equal(gate.shouldSend("/q", isTrackingAllowed(true, stored)), true, "resumes once for the current page");
}
console.log("analyticsConsent: all assertions passed");
