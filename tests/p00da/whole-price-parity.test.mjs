// MINI PHASE 00D-A, D4 - FRONTEND half of the whole-price parity check.
//   node --import ./tests/mp13/register-ts-resolver.mjs --test tests/p00da/whole-price-parity.test.mjs
//   BACKEND_DIR=/path/to/backend node --import ./tests/mp13/register-ts-resolver.mjs --test tests/p00da/whole-price-parity.test.mjs   (adds the side-by-side test)
// The same VECTORS table is asserted against the BACKEND implementation (src/common/utils/integer-price.util.ts) in backend
// src/common/utils/whole-price-parity.test.mjs. With BACKEND_DIR set, the two real modules are also loaded together and compared.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { checkWholePrice, isWholePrice, MAX_WHOLE_PRICE } from "../../src/lib/wholePrice.ts";

// ---- SHARED VECTORS (keep byte-identical in backend src/common/utils/whole-price-parity.test.mjs and frontend tests/p00da/whole-price-parity.test.mjs) ----
const MAX = 9_999_999_999;
// [raw, expectedOk, expectedValue (accepted only), label]
const VECTORS = [
  [5, true, 5, "number 5"], ["5", true, 5, 'string "5"'], [0, true, 0, "number 0"], ["0", true, 0, 'string "0"'],
  [" 5 ", true, 5, "padded string (trimmed)"], ["007", true, 7, "leading zeros"], ["4500", true, 4500, '"4500"'],
  [MAX, true, MAX, "maximum (number)"], [String(MAX), true, MAX, "maximum (string)"],
  ["+5", false, undefined, 'leading "+" is malformed'],
  ["5.0", false, undefined, 'string "5.0"'], ["5.5", false, undefined, 'string "5.5"'], [5.5, false, undefined, "number 5.5"], ["12.50", false, undefined, '"12.50"'],
  ["-5", false, undefined, 'string "-5"'], [-5, false, undefined, "number -5"],
  ["1e3", false, undefined, "exponent"], ["0x10", false, undefined, "hex"],
  ["", false, undefined, "empty string"], ["   ", false, undefined, "whitespace only"], ["\t\n", false, undefined, "tab/newline only"],
  [true, false, undefined, "true"], [false, false, undefined, "false"],
  [[], false, undefined, "empty array"], [[5], false, undefined, "array [5]"], [{}, false, undefined, "empty object"], [{ a: 5 }, false, undefined, "object"],
  [null, false, undefined, "null"], [undefined, false, undefined, "undefined"],
  [NaN, false, undefined, "NaN"], [Infinity, false, undefined, "Infinity"], [-Infinity, false, undefined, "-Infinity"],
  [MAX + 1, false, undefined, "maximum + 1 (number)"], [String(MAX + 1), false, undefined, "maximum + 1 (string)"],
  ["abc", false, undefined, "letters"], ["12abc", false, undefined, "digits + letters"], ["1,000", false, undefined, "thousands comma"], ["1_000", false, undefined, "underscore"],
  [".5", false, undefined, '".5"'], ["5.", false, undefined, '"5."'], ["١٢٣", false, undefined, "non-ASCII digits"],
];
// ---- END SHARED VECTORS ----

test("[EXECUTED] frontend checkWholePrice accepts / rejects exactly the shared vectors", () => {
  for (const [raw, ok, value, label] of VECTORS) {
    const r = checkWholePrice(raw);
    assert.equal(r.ok, ok, `${label}: ${JSON.stringify(raw)} -> ${JSON.stringify(r)}`);
    assert.equal(isWholePrice(raw), ok, label);
    if (ok) assert.strictEqual(r.value, value, label);
    else assert.ok(typeof r.reason === "string" && r.reason.length > 0, label);
  }
});

test("[EXECUTED] frontend: maximum supported value is the shared MAX; zero is valid; \"+5\" is rejected, \"-5\" reads as negative", () => {
  assert.equal(MAX_WHOLE_PRICE, MAX);
  assert.equal(checkWholePrice(0).ok, true);
  assert.equal(checkWholePrice(MAX).ok, true);
  assert.equal(checkWholePrice(MAX + 1).ok, false);
  assert.equal(checkWholePrice("+5").ok, false);
  assert.match(checkWholePrice("-5").reason, /negative/);
  assert.match(checkWholePrice("5.0").reason, /no decimals/);
});

const BACKEND = process.env.BACKEND_DIR;
const skip = BACKEND ? false : "set BACKEND_DIR to the backend project root to compare both implementations side by side";
test("[EXECUTED, cross-repo] frontend and backend implementations return the SAME result (ok, value, reason) for every vector and extra probe", { skip }, async () => {
  const be = await import(pathToFileURL(path.resolve(BACKEND, "src/common/utils/integer-price.util.ts")).href);
  assert.equal(be.MAX_WHOLE_PRICE, MAX_WHOLE_PRICE);
  const extra = ["-0", "00", "٥", "5\u00a0", "9".repeat(30), "-", "+", "5 5", "0.0", "-0.5", "١", 1e21, -0, 2 ** 53, 0.1 + 0.2, "٠"];
  for (const raw of [...VECTORS.map((v) => v[0]), ...extra]) {
    const a = checkWholePrice(raw), b = be.checkWholePrice(raw);
    assert.deepEqual(a, b, `${JSON.stringify(raw)}: frontend ${JSON.stringify(a)} vs backend ${JSON.stringify(b)}`);
  }
});
