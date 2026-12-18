import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { requestPreviewSetting, PreviewRequestError } from "./homepagePreviewRequest.ts";

test("preview route invokes the async renderer from a Server Component, outside the client status boundary", () => {
  const page = readFileSync(new URL("../app/(pages)/homepage-preview/page.tsx", import.meta.url), "utf8");
  const status = readFileSync(new URL("../app/(pages)/homepage-preview/HomepagePreviewClient.tsx", import.meta.url), "utf8");
  const renderer = readFileSync(new URL("../components/Home/layout/HomeLayoutRenderer.tsx", import.meta.url), "utf8");
  const builder = readFileSync(new URL("../app/admin/homepage-builder/_components/HomepageBuilder.tsx", import.meta.url), "utf8");

  assert.match(page, /import HomeLayoutRenderer from ["']@\/components\/Home\/layout\/HomeLayoutRenderer["']/);
  assert.match(page, /await loadHomepagePreviewLayout\(accessCookie\)/);
  assert.doesNotMatch(page, /<HomepagePreviewClient[^>]*clean=/);
  assert.doesNotMatch(status, /HomeLayoutRenderer|useAdminSession|getDraftLayout/);
  assert.match(renderer, /export default async function HomeLayoutRenderer/);
  assert.doesNotMatch(renderer.slice(0, renderer.indexOf("export default async function HomeLayoutRenderer")), /["']use client["']/);
  assert.match(builder, /<iframe[\s\S]*?src=\{HOME_PREVIEW_PATH\}/);
});

test("preview draft request uses the HttpOnly cookie in one bounded GET without client token transport", async () => {
  let calls = 0;
  let captured;
  const responseBody = { data: { value: { version: 1 } } };
  const result = await requestPreviewSetting(async (url, init) => {
    calls += 1;
    captured = { url, init };
    return new Response(JSON.stringify(responseBody), { status: 200, headers: { "Content-Type": "application/json" } });
  }, new URL("https://api.example.test/v1/settings/homepage_layout_draft"), "bikubuy_admin_access", "opaque-cookie-value", 15000);

  assert.deepEqual(result, responseBody);
  assert.equal(calls, 1);
  assert.equal(captured.init.method, "GET");
  assert.equal(captured.init.cache, "no-store");
  assert.equal(captured.init.headers.Cookie, "bikubuy_admin_access=opaque-cookie-value");
  assert.equal(captured.init.headers["X-Auth-Context"], "admin");
  assert.equal("Authorization" in captured.init.headers, false);
  assert.equal(captured.init.signal.aborted, false);
});

test("HTTP failures including 401, 403, 429 and 5xx are surfaced after one request, without automatic retry", async () => {
  for (const status of [401, 403, 429, 500, 503]) {
    let calls = 0;
    await assert.rejects(
      requestPreviewSetting(async () => {
        calls += 1;
        return new Response("{}", { status });
      }, new URL("https://api.example.test/v1/settings/homepage_layout_draft"), "bikubuy_admin_access", "cookie", 15000),
      (error) => error instanceof PreviewRequestError && error.status === status,
    );
    assert.equal(calls, 1);
  }
});

test("preview request aborts on timeout and surfaces network failures without retry", async () => {
  let timeoutCalls = 0;
  await assert.rejects(requestPreviewSetting((_, init) => new Promise((_, reject) => {
    timeoutCalls += 1;
    init.signal.addEventListener("abort", () => reject(init.signal.reason), { once: true });
  }), new URL("https://api.example.test/v1/settings/homepage_layout_draft"), "bikubuy_admin_access", "cookie", 5), { name: "TimeoutError" });
  assert.equal(timeoutCalls, 1);

  let networkCalls = 0;
  await assert.rejects(requestPreviewSetting(async () => {
    networkCalls += 1;
    throw new TypeError("network unavailable");
  }, new URL("https://api.example.test/v1/settings/homepage_layout_draft"), "bikubuy_admin_access", "cookie", 15000), /network unavailable/);
  assert.equal(networkCalls, 1);
});

test("preview retry is a deliberate navigation and does not mount a request loop", () => {
  const source = readFileSync(new URL("../app/(pages)/homepage-preview/HomepagePreviewClient.tsx", import.meta.url), "utf8");
  assert.match(source, /href=\{retryHref\}/);
  assert.doesNotMatch(source, /useEffect|setInterval|setTimeout|refetch\(/);
});
