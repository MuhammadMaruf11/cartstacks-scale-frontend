// Run with: node --experimental-strip-types --test tests/checkout/checkout-idempotency.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  CHECKOUT_KEY_STORAGE, checkoutFingerprint, getOrCreateCheckoutKey, clearCheckoutKey,
  classifyCheckoutError, extractConfirmedOrder, submitWithRecovery,
} from "../../src/lib/checkoutIdempotency.ts";

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), m }; };
const fp = checkoutFingerprint({ items: [{ productId: "p1", productVariationId: "v1", quantity: 2 }], phone: "01712345678", deliveryZoneId: "dhaka" });
const httpErr = (status, data) => ({ response: { status, data } });
const noSleep = async () => {};

test("same checkout attempt reuses the SAME key (retry, second click, reload)", () => {
  const s = mem(); let n = 0; const gen = () => `key-${++n}-aaaaaaaaaaaaaaaa`;
  const k1 = getOrCreateCheckoutKey(s, fp, 1000, gen);
  assert.equal(getOrCreateCheckoutKey(s, fp, 2000, gen), k1);
  assert.equal(n, 1);
});
test("changed cart/phone/zone/coupon gets a NEW key (genuine new checkout)", () => {
  const s = mem(); let n = 0; const gen = () => `key-${++n}-aaaaaaaaaaaaaaaa`;
  const k1 = getOrCreateCheckoutKey(s, fp, 1000, gen);
  const fp2 = checkoutFingerprint({ items: [{ productId: "p1", productVariationId: "v1", quantity: 3 }], phone: "01712345678", deliveryZoneId: "dhaka" });
  assert.notEqual(getOrCreateCheckoutKey(s, fp2, 1500, gen), k1);
});
test("a stale key (>30 min) is replaced; corrupt storage is tolerated; missing storage still returns a key", () => {
  const s = mem(); let n = 0; const gen = () => `key-${++n}-aaaaaaaaaaaaaaaa`;
  const k1 = getOrCreateCheckoutKey(s, fp, 0, gen);
  assert.notEqual(getOrCreateCheckoutKey(s, fp, 31 * 60 * 1000, gen), k1);
  s.m.set(CHECKOUT_KEY_STORAGE, "{not json");
  assert.ok(getOrCreateCheckoutKey(s, fp, 5, gen));
  assert.ok(getOrCreateCheckoutKey(null, fp, 5, gen));
});
test("clearCheckoutKey removes the key (after a confirmed order)", () => {
  const s = mem(); getOrCreateCheckoutKey(s, fp); clearCheckoutKey(s);
  assert.equal(s.getItem(CHECKOUT_KEY_STORAGE), null);
});
test("generated keys satisfy the server's 16-100 URL-safe format", async () => {
  const { newCheckoutKey } = await import("../../src/lib/checkoutIdempotency.ts");
  assert.match(newCheckoutKey(), /^[A-Za-z0-9_-]{16,100}$/);
});
test("error classification: only server-answered, pre-commit refusals are definitive", () => {
  assert.equal(classifyCheckoutError(httpErr(400)), "definitive");
  assert.equal(classifyCheckoutError(httpErr(422)), "definitive");
  assert.equal(classifyCheckoutError(httpErr(409, { code: "IDEMPOTENCY_KEY_REUSED" })), "definitive");
  assert.equal(classifyCheckoutError(httpErr(500)), "ambiguous");
  assert.equal(classifyCheckoutError(httpErr(502)), "ambiguous");
  assert.equal(classifyCheckoutError(httpErr(429)), "ambiguous");
  assert.equal(classifyCheckoutError(httpErr(409, { code: "ORDER_IN_PROGRESS" })), "ambiguous");
  assert.equal(classifyCheckoutError(new Error("Network Error")), "ambiguous");
});
test("extractConfirmedOrder handles the {success,data} envelope and rejects responses without an order number", () => {
  assert.equal(extractConfirmedOrder({ success: true, data: { id: "1", orderNumber: "BK000001" } }).orderNumber, "BK000001");
  assert.equal(extractConfirmedOrder({ orderNumber: "BK2" }).orderNumber, "BK2");
  assert.equal(extractConfirmedOrder({ success: true, data: {} }), null);
  assert.equal(extractConfirmedOrder(null), null);
});
test("success on first try: confirmed, one call", async () => {
  let calls = 0;
  const r = await submitWithRecovery(async () => { calls++; return { orderNumber: "BK1" }; }, { sleep: noSleep });
  assert.deepEqual([r.status, calls], ["confirmed", 1]);
});
test("network interruption then success: retried automatically, ends confirmed (server returns the existing order)", async () => {
  let calls = 0;
  const r = await submitWithRecovery(async () => { if (++calls < 3) throw new Error("Network Error"); return { orderNumber: "BK1" }; }, { sleep: noSleep });
  assert.deepEqual([r.status, calls], ["confirmed", 3]);
});
test("a 500 is retried, a definitive 400 is NOT (cart/form preserved by the caller)", async () => {
  let calls = 0;
  const bad = await submitWithRecovery(async () => { calls++; throw httpErr(400, { message: "Insufficient stock" }); }, { sleep: noSleep });
  assert.deepEqual([bad.status, calls], ["failed", 1]);
  calls = 0;
  const srv = await submitWithRecovery(async () => { calls++; throw httpErr(500); }, { retries: 2, sleep: noSleep });
  assert.deepEqual([srv.status, calls], ["unconfirmed", 3]);
});
test("backoff grows between ambiguous retries", async () => {
  const waits = [];
  await submitWithRecovery(async () => { throw new Error("x"); }, { retries: 2, delayMs: 100, sleep: async (ms) => { waits.push(ms); } });
  assert.deepEqual(waits, [100, 200]);
});
