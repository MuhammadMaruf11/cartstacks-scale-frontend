import test from "node:test";
import assert from "node:assert/strict";
import { isFeatureFlagEnabled } from "./featureFlags.ts";

test("frontend feature flags are enabled only by the exact string true", () => {
  assert.equal(isFeatureFlagEnabled(undefined), false);
  assert.equal(isFeatureFlagEnabled(""), false);
  assert.equal(isFeatureFlagEnabled("false"), false);
  assert.equal(isFeatureFlagEnabled("TRUE"), false);
  assert.equal(isFeatureFlagEnabled("true"), true);
});
