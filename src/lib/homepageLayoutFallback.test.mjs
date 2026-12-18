import test from "node:test";
import assert from "node:assert/strict";
import { loadHomepageLayout, unwrapSettingValue } from "./homepageLayoutFallback.ts";

const missing = () => Object.assign(new Error("missing"), { response: { status: 404 } });
const httpError = (status) => Object.assign(new Error(`HTTP ${status}`), { response: { status } });
const parseLayout = (value) => {
  if (!value || typeof value.layout !== "string") throw new Error("Malformed layout");
  return value.layout;
};
const parseLegacy = (value) => {
  if (!value || !Array.isArray(value.sections) || value.sections.some((section) => !section || typeof section !== "object")) {
    throw new Error("Malformed legacy sections");
  }
  return value.sections;
};
const buildDefault = (sections) => `default:${sections?.length ?? "built-in"}`;
const isMissing = (error) => error?.response?.status === 404;
const options = (overrides = {}) => ({
  readDraft: async () => { throw missing(); },
  readPublished: async () => null,
  readLegacy: async () => null,
  isMissing,
  parseLayout,
  parseLegacy,
  buildDefault,
  ...overrides,
});

test("draft 404 falls back to a valid published layout", async () => {
  let legacyCalls = 0;
  const result = await loadHomepageLayout(options({
    readPublished: async () => ({ layout: "published" }),
    readLegacy: async () => { legacyCalls += 1; return null; },
  }));
  assert.deepEqual(result, { layout: "published", source: "published" });
  assert.equal(legacyCalls, 0);
});

test("a valid draft wins without requesting published or legacy settings", async () => {
  let fallbackCalls = 0;
  const result = await loadHomepageLayout(options({
    readDraft: async () => ({ layout: "draft" }),
    readPublished: async () => { fallbackCalls += 1; return null; },
    readLegacy: async () => { fallbackCalls += 1; return null; },
  }));
  assert.deepEqual(result, { layout: "draft", source: "draft" });
  assert.equal(fallbackCalls, 0);
});

test("draft and published 404 fall back to valid legacy settings", async () => {
  const result = await loadHomepageLayout(options({
    readPublished: async () => { throw missing(); },
    readLegacy: async () => ({ sections: [{ id: "legacy-1" }] }),
  }));
  assert.deepEqual(result, { layout: "default:1", source: "default" });
});

test("genuinely missing published and legacy settings use the established default", async () => {
  const result = await loadHomepageLayout(options({
    readPublished: async () => { throw missing(); },
    readLegacy: async () => { throw missing(); },
  }));
  assert.deepEqual(result, { layout: "default:built-in", source: "default" });
});

for (const [name, error] of [
  ["network", new TypeError("network unavailable")],
  ["server", httpError(500)],
  ["unauthorized", httpError(401)],
  ["forbidden", httpError(403)],
]) {
  test(`published ${name} error is surfaced`, async () => {
    await assert.rejects(loadHomepageLayout(options({ readPublished: async () => { throw error; } })), error);
  });

  test(`legacy ${name} error is surfaced`, async () => {
    await assert.rejects(loadHomepageLayout(options({
      readPublished: async () => { throw missing(); },
      readLegacy: async () => { throw error; },
    })), error);
  });
}

test("malformed published and legacy settings are surfaced", async () => {
  await assert.rejects(loadHomepageLayout(options({ readPublished: async () => ({ unexpected: true }) })), /Malformed layout/);
  await assert.rejects(loadHomepageLayout(options({
    readPublished: async () => { throw missing(); },
    readLegacy: async () => ({ unexpected: true }),
  })), /Malformed legacy sections/);
  assert.throws(() => unwrapSettingValue({ unexpected: true }), /response was invalid/);
});

test("unexpected draft errors and cancellation do not trigger fallbacks", async () => {
  let publishedCalls = 0;
  await assert.rejects(loadHomepageLayout(options({
    readDraft: async () => { throw httpError(503); },
    readPublished: async () => { publishedCalls += 1; return null; },
  })), /HTTP 503/);
  await assert.rejects(loadHomepageLayout(options({
    readDraft: async () => { throw Object.assign(new Error("aborted"), { name: "AbortError" }); },
  })), /aborted/);
  assert.equal(publishedCalls, 0);
});
