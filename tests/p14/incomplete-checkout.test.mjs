// Run with: npx tsx --test tests/p14/incomplete-checkout.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  rowActions, canRetryEmail, emailStatusLabel, reasonLabel, stageFor, stageRank, buildTrackPayload, trackSignature, createTrackGate,
  shouldTrack, hasRecoveryChannel, validEmail, tokenFromHash, STATE_LABEL, CHECKOUT_STAGES,
} from "../../src/lib/incompleteCheckout.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const KEY = "0123456789abcdef-KEY";

test("admin row actions follow permissions and the unknown-outcome rule", () => {
  const base = { status: "ACTIVE", emailsSent: 0, latestEmailStatus: null };
  const all = { canSend: true, canManage: true, maxEmails: 2 };
  assert.deepEqual(rowActions(base, all), { send: true, retry: false, disable: true, unknownWarning: false });
  assert.deepEqual(rowActions(base, { canSend: false, canManage: false, maxEmails: 2 }), { send: false, retry: false, disable: false, unknownWarning: false });
  assert.equal(rowActions(base, { ...all, canSend: false }).send, false);
  assert.equal(rowActions(base, { ...all, canManage: false }).disable, false);
  // finished attempts offer nothing
  for (const status of ["COMPLETED", "EXPIRED", "CLOSED", "DISABLED"]) {
    assert.deepEqual(rowActions({ ...base, status }, all), { send: false, retry: false, disable: false, unknownWarning: false });
  }
  // limit reached / in flight
  assert.equal(rowActions({ ...base, emailsSent: 2 }, all).send, false);
  assert.equal(rowActions({ ...base, latestEmailStatus: "PENDING" }, all).send, false);
  assert.equal(rowActions({ ...base, latestEmailStatus: "SENDING" }, all).send, false);
  // a definite failure may be retried but not sent again from scratch
  const failed = rowActions({ ...base, latestEmailStatus: "FAILED", latestEmailOutcomeUnknown: false }, all);
  assert.equal(failed.retry, true);
  // UNKNOWN outcome: no retry, no send, a visible warning
  const unknown = rowActions({ ...base, latestEmailStatus: "FAILED", latestEmailOutcomeUnknown: true }, all);
  assert.deepEqual(unknown, { send: false, retry: false, disable: true, unknownWarning: true });
});

test("per-email retry is never offered for an unknown outcome or a finished attempt", () => {
  assert.equal(canRetryEmail({ status: "FAILED", outcomeUnknown: false }, "ACTIVE", true), true);
  assert.equal(canRetryEmail({ status: "FAILED", outcomeUnknown: true }, "ACTIVE", true), false);
  assert.equal(canRetryEmail({ status: "FAILED" }, "COMPLETED", true), false);
  assert.equal(canRetryEmail({ status: "FAILED" }, "ACTIVE", false), false);
  assert.equal(canRetryEmail({ status: "SENT" }, "ACTIVE", true), false);
});

test("labels", () => {
  assert.equal(emailStatusLabel("FAILED", true), "Outcome unknown");
  assert.equal(emailStatusLabel("FAILED", false), "Failed");
  assert.equal(reasonLabel("cooldown"), "Recipient was e-mailed recently");
  assert.equal(reasonLabel(null), "");
  for (const s of ["IN_PROGRESS", "ELIGIBLE", "QUEUED", "SENT", "FAILED", "COMPLETED", "EXPIRED", "DISABLED", "RECOVERED"]) assert.ok(STATE_LABEL[s], s);
});

test("stage is derived from what the customer has done, in order", () => {
  assert.equal(stageFor({}), "STARTED");
  assert.equal(stageFor({ email: "a@b.co" }), "CONTACT");
  assert.equal(stageFor({ phone: "01712345678" }), "CONTACT");
  assert.equal(stageFor({ email: "a@b.co", deliveryZoneId: "z1" }), "SHIPPING");
  assert.equal(stageFor({ deliveryZoneId: "z1", paymentMethod: "m1" }), "PAYMENT");
  assert.equal(stageFor({ deliveryZoneId: "z1", paymentMethod: "m1", placing: true }), "PLACING");
  assert.ok(stageRank("PAYMENT") > stageRank("SHIPPING"));
  assert.deepEqual([...CHECKOUT_STAGES], ["STARTED", "CONTACT", "SHIPPING", "PAYMENT", "PLACING"]);
});

test("track payload carries ids and quantities only: no prices, address, name or payment data", () => {
  const p = buildTrackPayload({
    attemptKey: KEY,
    items: [{ productId: "p1", productVariationId: "v1", quantity: 2, price: 99, name: "x" }, { productId: "p1", productVariationId: "v1", quantity: 1 }, { productId: "", quantity: 1 }],
    email: " jo@example.com ", phone: "01712345678", deliveryZoneId: "z1", couponCode: " SAVE ", paymentMethod: "m1",
  });
  assert.deepEqual(p, {
    attemptKey: KEY, stage: "PAYMENT", items: [{ productId: "p1", productVariationId: "v1", quantity: 3 }],
    contactEmail: "jo@example.com", contactPhone: "01712345678", deliveryZoneId: "z1", couponCode: "SAVE",
  });
  assert.doesNotMatch(JSON.stringify(p), /price|address|name|card|cvv|password|otp/i);
});

test("a phone is never sent without a valid e-mail, and a bad key or empty cart is not tracked", () => {
  const p = buildTrackPayload({ attemptKey: KEY, items: [{ productId: "p1", quantity: 1 }], email: "nope", phone: "01712345678" });
  assert.equal(p.contactEmail, undefined);
  assert.equal(p.contactPhone, undefined);
  assert.equal(buildTrackPayload({ attemptKey: "short", items: [{ productId: "p1", quantity: 1 }] }), null);
  assert.equal(buildTrackPayload({ attemptKey: KEY, items: [] }), null);
  assert.equal(validEmail("a@b"), undefined);
  assert.equal(validEmail(" a@b.co "), "a@b.co");
});

test("tracking is gated by analytics consent, an unconfirmed order and a recovery channel", () => {
  const ok = { consent: true, orderConfirmed: false, hasKey: true, itemCount: 1, hasChannel: true };
  assert.equal(shouldTrack(ok), true);
  assert.equal(shouldTrack({ ...ok, consent: false }), false); // no analytics before consent
  assert.equal(shouldTrack({ ...ok, orderConfirmed: true }), false);
  assert.equal(shouldTrack({ ...ok, itemCount: 0 }), false);
  assert.equal(shouldTrack({ ...ok, hasKey: false }), false);
  assert.equal(shouldTrack({ ...ok, hasChannel: false }), false);
  assert.equal(hasRecoveryChannel(true, ""), true);
  assert.equal(hasRecoveryChannel(false, "jo@example.com"), true);
  assert.equal(hasRecoveryChannel(false, "jo"), false);
});

test("the track gate sends changes, suppresses unchanged repeats, heartbeats, and stops for good", () => {
  const g = createTrackGate(1500, 1000);
  const p = buildTrackPayload({ attemptKey: KEY, items: [{ productId: "p1", quantity: 1 }], email: "jo@example.com" });
  const sig = trackSignature(p);
  assert.equal(g.shouldSend(sig, 0), true);
  g.markSent(sig, 0);
  assert.equal(g.shouldSend(sig, 500), false);
  assert.equal(g.shouldSend(sig, 1000), true); // heartbeat
  const changed = trackSignature({ ...p, stage: "SHIPPING" });
  assert.notEqual(changed, sig);
  assert.equal(g.shouldSend(changed, 600), true);
  g.stop();
  assert.equal(g.shouldSend(changed, 99999), false);
  assert.equal(g.isStopped, true);
  g.reset();
  assert.equal(g.shouldSend(changed, 0), true);
});

test("recovery link token is read from the URL fragment only", () => {
  const t = "A".repeat(43);
  assert.equal(tokenFromHash(`#t=${t}`), t);
  assert.equal(tokenFromHash("#t=short"), null);
});

test("sidebar entry and admin page are gated by incomplete_checkouts.view, separately from abandoned carts", () => {
  const side = read("src/app/admin/_components/constant/adminSidebarData.tsx");
  assert.match(side, /path: "\/admin\/incomplete-checkouts",\s*permission: "incomplete_checkouts\.view"/);
  assert.match(side, /path: "\/admin\/abandoned-carts",\s*permission: "abandoned_carts\.view"/);
  const access = read("src/hooks/useIncompleteCheckoutAccess.ts");
  for (const k of ["incomplete_checkouts.view", "incomplete_checkouts.manage", "incomplete_checkouts.send_recovery"]) assert.ok(access.includes(`"${k}"`), k);
  assert.doesNotMatch(access, /abandoned_carts/);
  const client = read("src/app/admin/incomplete-checkouts/_components/IncompleteCheckoutsClient.tsx");
  assert.match(client, /!canView/);
  assert.match(client, /canManage && <Button type="primary" icon=\{<SettingOutlined \/>\}/); // settings only with manage
  assert.match(client, /rowActions\(/);
  assert.match(client, /enabled = !accessLoading && canView/); // no admin request is made without view
});

test("no admin screen shows full contact details or the attempt key", () => {
  const client = read("src/app/admin/incomplete-checkouts/_components/IncompleteCheckoutsClient.tsx");
  assert.doesNotMatch(client, /attemptKey|tokenHash|contactEmail|contactPhone/);
});

test("storefront wiring: consent-gated tracker, minimal form hook, recovery page reads the fragment", () => {
  const hook = read("src/hooks/useCheckoutTracking.ts");
  assert.match(hook, /useAnalyticsConsent/);
  assert.match(hook, /shouldTrack\(/);
  assert.match(hook, /getOrCreateCheckoutKey/);
  const idx = read("src/app/(pages)/checkout/_components/index.tsx");
  assert.match(idx, /useCheckoutTracking\(/);
  assert.match(idx, /setOrderConfirmed\(true\)/);
  const form = read("src/app/(pages)/checkout/_components/ShippingForm.tsx");
  assert.match(form, /onFormChange\?\./);
  assert.doesNotMatch(form.match(/onFormChange\?\.\(\{[^}]*\}\)/)?.[0] ?? "", /name|address|card/i);
  const rec = read("src/app/(pages)/checkout/recover/_components/RecoverCheckoutClient.tsx");
  assert.match(rec, /tokenFromHash\(window\.location\.hash\)/);
  assert.match(rec, /replaceState\(null, "", window\.location\.pathname\)/);
  const ep = read("src/lib/endpoints.ts");
  assert.match(ep, /\/v1\/checkout-recovery\/track/);
  assert.match(ep, /\/v1\/incomplete-checkouts\/stats/);
});

test("Phase 10A frontend files are untouched by 10B wiring", () => {
  assert.doesNotMatch(read("src/lib/abandonedCart.ts"), /incomplete/i);
  assert.doesNotMatch(read("src/app/admin/abandoned-carts/_components/AbandonedCartsClient.tsx"), /incomplete/i);
});
