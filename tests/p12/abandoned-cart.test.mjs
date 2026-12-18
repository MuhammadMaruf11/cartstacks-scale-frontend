// Run with: npx tsx --test tests/p12/abandoned-cart.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  tokenFromHash, buildSyncItems, syncSignature, splitRecoveredLines, recoveredLineToCartItem, rowActions, reasonLabel,
  createSyncGate, isRetryableRedeemError, emailStatusLabel, canRetryEmail,
} from "../../src/lib/abandonedCart.ts";

const TOKEN = "A".repeat(43);

test("tokenFromHash accepts only a 43-char base64url token", () => {
  assert.equal(tokenFromHash(`#t=${TOKEN}`), TOKEN);
  assert.equal(tokenFromHash(`t=${TOKEN}`), TOKEN);
  assert.equal(tokenFromHash(`#t=${TOKEN}&x=1`), TOKEN);
  assert.equal(tokenFromHash("#t=short"), null);
  assert.equal(tokenFromHash(`#t=${TOKEN}x`), null);
  assert.equal(tokenFromHash(`#t=${"!".repeat(43)}`), null);
  assert.equal(tokenFromHash(""), null);
  assert.equal(tokenFromHash(null), null);
  assert.equal(tokenFromHash(undefined), null);
  assert.equal(tokenFromHash("#other=1"), null);
});

test("buildSyncItems drops invalid lines, merges duplicates, caps quantity and count", () => {
  const out = buildSyncItems([
    { productId: "p1", quantity: 1 },
    { productId: "p1", quantity: 2 },
    { productId: "p1", productVariationId: "v1", quantity: 1 },
    { productId: "", quantity: 1 },
    { productId: "p2", quantity: 0 },
    { productId: "p3", quantity: 1.5 },
    { productId: "p4", quantity: 998 },
    { productId: "p4", quantity: 5 },
  ]);
  assert.deepEqual(out, [
    { productId: "p1", quantity: 3 },
    { productId: "p1", productVariationId: "v1", quantity: 1 },
    { productId: "p4", quantity: 999 },
  ]);
  const many = Array.from({ length: 80 }, (_, i) => ({ productId: `p${i}`, quantity: 1 }));
  assert.equal(buildSyncItems(many).length, 50);
});

test("syncSignature is order independent and changes with content", () => {
  const a = [{ productId: "a", quantity: 1 }, { productId: "b", quantity: 2 }];
  const b = [{ productId: "b", quantity: 2 }, { productId: "a", quantity: 1 }];
  assert.equal(syncSignature(a), syncSignature(b));
  assert.notEqual(syncSignature(a), syncSignature([{ productId: "a", quantity: 2 }, { productId: "b", quantity: 2 }]));
});

test("splitRecoveredLines separates restorable, unavailable and adjusted lines", () => {
  const lines = [
    { productId: "a", productVariationId: null, name: "A", available: true, quantity: 2, unitPrice: 10 },
    { productId: "b", productVariationId: null, name: "B", available: true, quantity: 1, unitPrice: 5, adjusted: true },
    { productId: "c", productVariationId: null, name: "C", available: false, quantity: 0, reason: "out_of_stock" },
    { productId: "d", productVariationId: null, name: "D", available: true, quantity: 1, unitPrice: null },
  ];
  const r = splitRecoveredLines(lines);
  assert.deepEqual(r.restorable.map((l) => l.productId), ["a", "b"]);
  assert.deepEqual(r.unavailable.map((l) => l.productId), ["c", "d"]);
  assert.deepEqual(r.adjusted.map((l) => l.productId), ["b"]);
});

test("recoveredLineToCartItem uses the server's current price and omits absent optionals", () => {
  const item = recoveredLineToCartItem({ productId: "p", productVariationId: null, name: "N", available: true, quantity: 1, unitPrice: 12.5 });
  assert.equal(item.price, 12.5);
  assert.equal(item.sku, "p");
  assert.equal("productVariationId" in item, false);
  assert.equal("weight" in item, false);
  const v = recoveredLineToCartItem({ productId: "p", productVariationId: "v", name: "N", available: true, quantity: 1, unitPrice: 1, sku: "S1", weight: 0, availableStock: 3 });
  assert.equal(v.sku, "S1");
  assert.equal(v.productVariationId, "v");
  assert.equal(v.weight, 0);
  assert.equal(v.availableStock, 3);
});

test("rowActions is gated by permission, status, in-flight email and send limit", () => {
  const row = { status: "ABANDONED", emailsSent: 0, latestEmailStatus: null };
  const all = { canSend: true, canManage: true, maxEmails: 2 };
  assert.deepEqual(rowActions(row, all), { send: true, retry: false, disable: true });
  assert.deepEqual(rowActions(row, { canSend: false, canManage: false, maxEmails: 2 }), { send: false, retry: false, disable: false });
  assert.equal(rowActions({ ...row, latestEmailStatus: "PENDING" }, all).send, false);
  assert.equal(rowActions({ ...row, latestEmailStatus: "SENDING" }, all).send, false);
  assert.equal(rowActions({ ...row, emailsSent: 2 }, all).send, false);
  assert.deepEqual(rowActions({ ...row, latestEmailStatus: "FAILED" }, all), { send: true, retry: true, disable: true });
  assert.deepEqual(rowActions({ ...row, status: "RECOVERED" }, all), { send: false, retry: false, disable: false });
  assert.deepEqual(rowActions({ ...row, status: "CLOSED" }, all), { send: false, retry: false, disable: false });
  assert.equal(rowActions(row, { canSend: false, canManage: true, maxEmails: 2 }).send, false);
});

test("reasonLabel maps known codes and passes unknown text through", () => {
  assert.equal(reasonLabel("cart_changed"), "Customer changed the cart");
  assert.equal(reasonLabel("weird"), "weird");
  assert.equal(reasonLabel(null), "");
});

test("sidebar entry for Abandoned Carts requires abandoned_carts.view", () => {
  const src = readFileSync(new URL("../../src/app/admin/_components/constant/adminSidebarData.tsx", import.meta.url), "utf8");
  const i = src.indexOf("/admin/abandoned-carts");
  assert.ok(i > 0, "sidebar entry present");
  const block = src.slice(Math.max(0, i - 300), i + 300);
  assert.match(block, /permission:\s*"abandoned_carts\.view"/);
});

test("account switch A -> B with an IDENTICAL cart signature still syncs B's cart", () => {
  const gate = createSyncGate();
  const sig = syncSignature(buildSyncItems([{ productId: "p1", productVariationId: "v1", quantity: 2 }]));
  assert.equal(gate.shouldSend("A", sig, true), true);
  gate.markSent("A", sig);
  assert.equal(gate.shouldSend("A", sig, true), false, "unchanged cart of the same customer is not re-sent");
  assert.equal(gate.shouldSend("B", sig, true), true, "new customer: nothing is known about ITS server cart");
  gate.markSent("B", sig);
  assert.equal(gate.shouldSend("B", sig, true), false);
  assert.equal(gate.shouldSend("A", sig, true), true, "switching back syncs again too");
});

test("a late response for the previous customer is ignored (cannot suppress the new customer's first sync)", () => {
  const gate = createSyncGate();
  gate.shouldSend("A", "sig", true); // A's request goes out
  assert.equal(gate.shouldSend("B", "sig", true), true); // user switched to B
  gate.markSent("A", "sig"); // A's response arrives late
  assert.equal(gate.shouldSend("B", "sig", true), true, "B is still unsynced");
});

test("nothing is sent before the stored cart is hydrated, or without a customer id (no wiping a server cart with an empty store)", () => {
  const gate = createSyncGate();
  assert.equal(gate.shouldSend("A", "", false), false);
  assert.equal(gate.shouldSend(null, "x", true), false);
  assert.equal(gate.shouldSend(undefined, "x", true), false);
  assert.equal(gate.shouldSend("A", "", true), true, "after hydration an empty cart is a real state and syncs");
});

test("logout resets the gate", () => {
  const gate = createSyncGate();
  gate.shouldSend("A", "s", true);
  gate.markSent("A", "s");
  gate.reset();
  assert.equal(gate.shouldSend("A", "s", true), true);
});

test("buildSyncItems keeps a line without a variation id (the server resolves it), never invents one", () => {
  assert.deepEqual(buildSyncItems([{ productId: "p1", quantity: 1 }]), [{ productId: "p1", quantity: 1 }]);
});

test("a recovered line with a resolved variation id is restored under that explicit id", () => {
  const item = recoveredLineToCartItem({ productId: "p", productVariationId: "resolved-1", name: "N", available: true, quantity: 1, unitPrice: 3 });
  assert.equal(item.productVariationId, "resolved-1");
  assert.equal(item.price, 3);
});

test("a line that could not be priced is reported unavailable, never restored with an invented price", () => {
  const r = splitRecoveredLines([{ productId: "p", productVariationId: null, name: "N", available: true, quantity: 1, unitPrice: null }]);
  assert.equal(r.restorable.length, 0);
  assert.equal(r.unavailable.length, 1);
});

test("only a response-less / 5xx / 429 redeem failure is worth a 'try again' button", () => {
  assert.equal(isRetryableRedeemError(new Error("Network Error")), true);
  assert.equal(isRetryableRedeemError({ response: { status: 503 } }), true);
  assert.equal(isRetryableRedeemError({ response: { status: 429 } }), true);
  assert.equal(isRetryableRedeemError({ response: { status: 410 } }), false);
  assert.equal(isRetryableRedeemError({ response: { status: 404 } }), false);
  assert.equal(isRetryableRedeemError(null), true);
});

test("UNKNOWN outcome: shown as such, no retry action, and 'send now' is blocked", () => {
  assert.equal(emailStatusLabel("FAILED", true), "Outcome unknown");
  assert.equal(emailStatusLabel("FAILED", false), "Failed");
  assert.equal(emailStatusLabel("FAILED"), "Failed");
  assert.equal(emailStatusLabel("SENT", true), "Sent");
  const all = { canSend: true, canManage: true, maxEmails: 2 };
  const failedUnknown = { status: "ABANDONED", emailsSent: 0, latestEmailStatus: "FAILED", latestEmailOutcomeUnknown: true };
  assert.deepEqual(rowActions(failedUnknown, all), { send: false, retry: false, disable: true });
  const failedKnown = { status: "ABANDONED", emailsSent: 0, latestEmailStatus: "FAILED", latestEmailOutcomeUnknown: false };
  assert.deepEqual(rowActions(failedKnown, all), { send: true, retry: true, disable: true });
  assert.equal(canRetryEmail({ status: "FAILED", outcomeUnknown: true }, "ABANDONED", true), false);
  assert.equal(canRetryEmail({ status: "FAILED", outcomeUnknown: false }, "ABANDONED", true), true);
  assert.equal(canRetryEmail({ status: "FAILED", outcomeUnknown: false }, "ABANDONED", false), false);
  assert.equal(canRetryEmail({ status: "FAILED", outcomeUnknown: false }, "CLOSED", true), false);
  assert.equal(canRetryEmail({ status: "SENT", outcomeUnknown: false }, "ABANDONED", true), false);
});

test("the admin screen has no raw retry path for unknown outcomes (it goes through canRetryEmail)", () => {
  const src = readFileSync(new URL("../../src/app/admin/abandoned-carts/_components/AbandonedCartsClient.tsx", import.meta.url), "utf8");
  assert.match(src, /canRetryEmail\(e, d\.status, canManage\)/);
  assert.doesNotMatch(src, /e\.status === "FAILED" && d\.status === "ABANDONED"/);
  assert.match(src, /outcomeUnknown/);
});

test("CartSync uses the per-customer gate and waits for the persisted cart", () => {
  const src = readFileSync(new URL("../../src/components/common/CartSync.tsx", import.meta.url), "utf8");
  assert.match(src, /createSyncGate/);
  assert.match(src, /hasHydrated/);
  assert.doesNotMatch(src, /lastSig/);
});
