// Run with: npx tsx --test tests/p6/image-hosts.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import * as ns from "../../next.config.ts";

// tsx loads next.config.ts as CommonJS, so the exports may sit on ns.default.
const mod = typeof ns.resolveImageHosts === "function" ? ns : ns.default;
const resolveImageHosts = mod.resolveImageHosts;
const nextConfig = typeof mod.default === "function" ? mod.default : ns.default;

const BUILD = "phase-production-build";
const DEV = "phase-development-server";
const START = "phase-production-server";

test("production build is BLOCKED until a choice is made, with actionable text", () => {
  assert.throws(() => resolveImageHosts({}, BUILD), /IMAGE_REMOTE_HOSTS[\s\S]*IMAGE_ALLOW_ANY_HOST/);
});
test("only local development gets a wildcard; production start requires the allowlist", () => {
  assert.equal(resolveImageHosts({}, DEV).wildcard, true);
  assert.throws(() => resolveImageHosts({}, START), /IMAGE_REMOTE_HOSTS/);
  assert.deepEqual(resolveImageHosts({ IMAGE_REMOTE_HOSTS: "res.cloudinary.com" }, START), { wildcard: false, hosts: ["res.cloudinary.com"] });
});
test("an allowlist is used verbatim and wildcard subdomains are accepted", () => {
  const r = resolveImageHosts({ IMAGE_REMOTE_HOSTS: " res.cloudinary.com, *.example.com ,i.ytimg.com" }, BUILD);
  assert.deepEqual(r.hosts, ["res.cloudinary.com", "*.example.com", "i.ytimg.com"]);
  assert.equal(r.wildcard, false);
});
test("IMAGE_ALLOW_ANY_HOST=true is the explicit, knowing opt-out", () => {
  const r = resolveImageHosts({ IMAGE_ALLOW_ANY_HOST: "true" }, BUILD);
  assert.equal(r.wildcard, true);
});
test("invalid entries and conflicting settings are rejected", () => {
  for (const bad of ["https://res.cloudinary.com", "res.cloudinary.com/path", "localhost", "a b.com", "*"]) {
    assert.throws(() => resolveImageHosts({ IMAGE_REMOTE_HOSTS: bad }, BUILD), /invalid entries/);
  }
  assert.throws(() => resolveImageHosts({ IMAGE_REMOTE_HOSTS: "a.com", IMAGE_ALLOW_ANY_HOST: "true" }, BUILD), /not both/);
});
test("the produced Next config contains exactly the allowlisted hosts, https only", () => {
  const saved = { ...process.env };
  process.env.IMAGE_REMOTE_HOSTS = "res.cloudinary.com,i.ytimg.com";
  process.env.NEXT_PUBLIC_SITE_URL = "https://shop.example.com"; // P9: production builds now also require the site URL
  try {
    const cfg = nextConfig(BUILD);
    assert.deepEqual(cfg.images.remotePatterns, [
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "i.ytimg.com" },
    ]);
    assert.equal(cfg.poweredByHeader, false);
  } finally {
    process.env = saved;
  }
});
