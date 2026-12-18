// Run with: npx tsx --test tests/p8/private-paths.test.mjs
// Guards against drift between next.config.ts (X-Robots-Tag), robots.ts and lib/seoPolicy.ts.
import test from "node:test";
import assert from "node:assert/strict";
import * as cfgNs from "../../next.config.ts";
import * as policyNs from "../../src/lib/seoPolicy.ts";

const cfg = cfgNs.default && cfgNs.PRIVATE_PATHS === undefined ? cfgNs.default : cfgNs;
const policy = policyNs.default ?? policyNs;
const makeConfig = typeof cfg.default === "function" ? cfg.default : cfgNs.default;

test("next.config PRIVATE_PATHS == seoPolicy PRIVATE_PATHS (no drift)", () => {
  assert.deepEqual([...cfg.PRIVATE_PATHS].sort(), [...policy.PRIVATE_PATHS].sort());
});

test("every private path (and its sub-paths) gets X-Robots-Tag noindex; public paths do not", async () => {
  process.env.IMAGE_ALLOW_ANY_HOST = "true";
  const rules = await makeConfig("phase-development-server").headers();
  const robotsRules = rules.filter((r) => r.headers.some((h) => h.key === "X-Robots-Tag"));
  const sources = robotsRules.map((r) => r.source);
  for (const p of policy.PRIVATE_PATHS) {
    assert.ok(sources.includes(p), `${p}`);
    assert.ok(sources.includes(`${p}/:path*`), `${p}/:path*`);
  }
  for (const r of robotsRules) assert.equal(r.headers.find((h) => h.key === "X-Robots-Tag").value, "noindex, nofollow");
  for (const pub of ["/", "/products", "/categories", "/about", "/campaign"]) assert.ok(!sources.some((s) => s === pub || s.startsWith(`${pub}/`) && pub !== "/"), pub);
});
