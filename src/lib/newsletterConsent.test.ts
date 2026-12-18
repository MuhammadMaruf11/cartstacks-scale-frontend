// Plain-assert tests (run with: npx tsx src/lib/newsletterConsent.test.ts); no test framework is installed.
import assert from "node:assert/strict";
import {
  audienceSummary, consentEvidence, consentNoteError, consentView, importConsentError, legacyConfirmError,
  suppressedChannelNames, tokenFromParam, viewFromInfo,
} from "./newsletterConsent";

// consent is visible and never implied
assert.deepEqual(consentView("OPTED_IN"), { label: "Opted in", color: "green", emailable: true, hint: "Explicit marketing consent is on record." });
assert.equal(consentView("NONE").emailable, false, "an imported/ordering contact is NOT marketable");
assert.equal(consentView(undefined).label, "No consent");
assert.equal(consentView("WITHDRAWN").color, "red");
const part = consentView("OPTED_IN", { email: true });
assert.equal(part.label, "Opted in · opted out of Email");
assert.equal(part.color, "orange");
assert.deepEqual(suppressedChannelNames({ email: true, sms: true }), ["Email", "SMS"]);
assert.deepEqual(suppressedChannelNames(undefined), []);

assert.match(consentEvidence({ consentAt: "2026-10-02T10:00:00Z", consentSource: "import_confirmed", consentNote: "Expo sheet" }), /confirmed at import · Expo sheet/);
assert.equal(consentEvidence({}), "No consent evidence recorded");

// import consent must be explained
assert.equal(importConsentError(false, ""), null, "unconfirmed import needs no note");
assert.ok(importConsentError(true, "yes"));
assert.ok(importConsentError(true, "         "));
assert.equal(importConsentError(true, "Expo opt-in sheet 2026"), null);
assert.ok(consentNoteError("ok", false));
assert.equal(consentNoteError("phone call", false), null);
assert.ok(consentNoteError("phone", true), "re-consent needs stronger evidence (10+)");
assert.equal(consentNoteError("customer asked on 2026-11-08", true), null);

// the audience sentence matches the numbers
const a = audienceSummary({ eligible: 1234, skippedInvalid: 2, excluded: { noConsent: 10, withdrawn: 1, suppressed: 5 } }, "email");
assert.equal(a.headline, "1,234 recipients will receive this email.");
assert.equal(a.level, "ok");
assert.deepEqual(a.reasons, ["10 without marketing consent", "5 unsubscribed or suppressed", "1 who withdrew consent", "2 without a valid address (listed as skipped)"]);
assert.equal(audienceSummary({ eligible: 1, skippedInvalid: 0, excluded: { noConsent: 0, withdrawn: 0, suppressed: 0 } }).headline, "1 recipient will receive this message.");
assert.equal(audienceSummary({ eligible: 0, skippedInvalid: 0, excluded: { noConsent: 3, withdrawn: 0, suppressed: 0 } }).level, "none");
assert.equal(audienceSummary({ eligible: 9, skippedInvalid: 0, excluded: { noConsent: 0, withdrawn: 0, suppressed: 0 }, overLimit: true, limit: 5000 }).level, "warn");

// public unsubscribe page: a link never acts by itself; bad input never reaches the API
assert.deepEqual(viewFromInfo(null, undefined), { kind: "missing" });
assert.deepEqual(viewFromInfo("v1.abc", { valid: false }), { kind: "invalid" });
assert.deepEqual(viewFromInfo("v1.abc", undefined), { kind: "invalid" });
assert.deepEqual(viewFromInfo("v1.abc", { valid: true, masked: "j***@x.com", channel: "EMAIL", alreadyUnsubscribed: false }), { kind: "ready", masked: "j***@x.com", channel: "EMAIL" });
assert.deepEqual(viewFromInfo("v1.abc", { valid: true, masked: "j***@x.com", channel: "EMAIL", alreadyUnsubscribed: true }), { kind: "already", masked: "j***@x.com", channel: "EMAIL" });
assert.deepEqual(viewFromInfo("v1.abc", { valid: true }), { kind: "invalid" }, "an incomplete response is not trusted");
assert.equal(tokenFromParam("v1.AbC-_09"), "v1.AbC-_09");
assert.equal(tokenFromParam(["v1.aaa", "v1.bbb"]), "v1.aaa");
for (const bad of [null, undefined, "", "junk", "v2.abc", "v1.", "v1.a b", "v1.<script>", "v1." + "A".repeat(1300)])
  assert.equal(tokenFromParam(bad as never), null);
// legacy sign-ups are visibly NOT marketable until the owner decides
const lg = consentView("NONE", undefined, "legacy_signup");
assert.equal(lg.label, "Legacy sign-up · not confirmed");
assert.equal(lg.emailable, false);
assert.equal(consentView("NONE", undefined, "import_confirmed").label, "No consent", "only the legacy source gets the legacy label");
assert.equal(consentView("OPTED_IN", undefined, "legacy_signup").label, "Opted in", "once confirmed, the status wins");
assert.match(consentEvidence({ consentAt: "2026-11-09T10:00:00Z", consentSource: "legacy_confirmed", consentNote: "Form said Subscribe" }), /legacy sign-ups confirmed by an admin · Form said Subscribe/);
assert.ok(legacyConfirmError(false, "x".repeat(40)), "needs the explicit tick");
assert.ok(legacyConfirmError(true, "too short"));
assert.equal(legacyConfirmError(true, "The form said Subscribe to offers; accepted"), null);
console.log("newsletterConsent: all assertions passed");
