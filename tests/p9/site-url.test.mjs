// Run with: npx tsx --test tests/p9/site-url.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import * as ns from "../../next.config.ts";

// Interop-safe lookup: depending on the runner (tsx CJS interop vs native ESM) the named exports are on the namespace or on
// `default`, and `default` may be the config function or the whole exports object.
const pick = (name) =>
  ns[name] ?? ns.default?.[name] ?? ns.default?.default?.[name];
const { resolveSiteUrl } = { resolveSiteUrl: pick("resolveSiteUrl") };
const nextConfig =
  pick("nextConfig") ??
  (typeof ns.default === "function" ? ns.default : ns.default?.default);
const BUILD = "phase-production-build";
const DEV = "phase-development-server";
const START = "phase-production-server";
const ok = { IMAGE_ALLOW_ANY_HOST: "true" };

test("production build is BLOCKED when NEXT_PUBLIC_SITE_URL is missing, with actionable text", () => {
  assert.throws(
    () => resolveSiteUrl({}, BUILD),
    /Production build blocked: NEXT_PUBLIC_SITE_URL is not set[\s\S]*docker build --build-arg NEXT_PUBLIC_SITE_URL[\s\S]*ALLOW_MISSING_SITE_URL/,
  );
  assert.throws(
    () => resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "   " }, BUILD),
    /is not set/,
  );
});

test("malformed values are blocked (path, query, spaces, scheme-less, ftp)", () => {
  for (const bad of [
    "shop.example.com",
    "https://shop.example.com/path",
    "https://shop.example.com/?a=1",
    "https://shop example.com",
    "ftp://shop.example.com",
    "https://",
    "//shop.example.com",
  ]) {
    assert.throws(
      () => resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: bad }, BUILD),
      /bare origin/,
      bad,
    );
  }
});

test("plain http is blocked for a public host but fine for localhost (local production build stays possible)", () => {
  assert.throws(
    () =>
      resolveSiteUrl(
        { NEXT_PUBLIC_SITE_URL: "http://shop.example.com" },
        BUILD,
      ),
    /must use https/,
  );
  for (const local of [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://[::1]:3000",
    "http://localhost",
  ]) {
    assert.equal(
      resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: local }, BUILD).problem,
      null,
      local,
    );
  }
});

test("a valid https origin passes; a trailing slash is tolerated and normalised away", () => {
  assert.equal(
    resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "https://shop.example.com" }, BUILD)
      .siteUrl,
    "https://shop.example.com",
  );
  assert.equal(
    resolveSiteUrl(
      { NEXT_PUBLIC_SITE_URL: "https://shop.example.com///" },
      BUILD,
    ).siteUrl,
    "https://shop.example.com",
  );
  assert.equal(
    resolveSiteUrl(
      { NEXT_PUBLIC_SITE_URL: "https://shop.example.com:8443" },
      BUILD,
    ).problem,
    null,
  );
});

test("pointing it at the API origin is caught (the classic misconfiguration)", () => {
  assert.throws(
    () =>
      resolveSiteUrl(
        {
          NEXT_PUBLIC_SITE_URL: "https://api.example.com",
          NEXT_PUBLIC_BASE_URL: "https://api.example.com/",
        },
        BUILD,
      ),
    /same as the API origin/,
  );
  assert.throws(
    () =>
      resolveSiteUrl(
        {
          NEXT_PUBLIC_SITE_URL: "https://api.example.com",
          NEXT_PRIVATE_BASE_URL: "https://API.example.com",
        },
        BUILD,
      ),
    /same as the API origin/,
  );
  assert.equal(
    resolveSiteUrl(
      {
        NEXT_PUBLIC_SITE_URL: "https://shop.example.com",
        NEXT_PUBLIC_BASE_URL: "https://api.example.com",
      },
      BUILD,
    ).problem,
    null,
  );
});

test("ALLOW_MISSING_SITE_URL=true is the explicit opt-out: builds, warns, reports an empty URL", () => {
  const warnings = [];
  const orig = console.warn;
  console.warn = (m) => warnings.push(String(m));
  try {
    const r = resolveSiteUrl({ ALLOW_MISSING_SITE_URL: "true" }, BUILD);
    assert.equal(r.siteUrl, "");
    assert.equal(r.allowedMissing, true);
    assert.match(warnings.join("\n"), /EMPTY sitemap/);
    // the opt-out does not need to be a typo-tolerant "truthy": only the literal string "true"
    assert.throws(
      () => resolveSiteUrl({ ALLOW_MISSING_SITE_URL: "1" }, BUILD),
      /Production build blocked/,
    );
  } finally {
    console.warn = orig;
  }
});

test("local development and `next start` are never blocked", () => {
  assert.equal(resolveSiteUrl({}, DEV).problem, "is not set");
  assert.doesNotThrow(() => resolveSiteUrl({}, DEV));
  assert.doesNotThrow(() => resolveSiteUrl({}, START));
  const orig = console.warn;
  console.warn = () => {};
  try {
    assert.doesNotThrow(() =>
      resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "garbage" }, DEV),
    );
  } finally {
    console.warn = orig;
  }
});

test("the full config function enforces BOTH production guards (image hosts and site URL)", () => {
  const saved = { ...process.env };
  try {
    process.env.IMAGE_ALLOW_ANY_HOST = "true";
    delete process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.ALLOW_MISSING_SITE_URL;
    assert.throws(() => nextConfig(BUILD), /NEXT_PUBLIC_SITE_URL/);
    process.env.NEXT_PUBLIC_SITE_URL = "https://shop.example.com";
    assert.doesNotThrow(() => nextConfig(BUILD));
    delete process.env.IMAGE_ALLOW_ANY_HOST;
    assert.throws(
      () => nextConfig(BUILD),
      /image optimisation is locked down[\s\S]*IMAGE_REMOTE_HOSTS/,
    ); // the existing guard still bites
    assert.doesNotThrow(() => nextConfig(DEV));
  } finally {
    process.env = saved;
  }
});
