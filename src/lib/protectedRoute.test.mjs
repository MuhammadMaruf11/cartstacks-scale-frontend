import test from "node:test";
import assert from "node:assert/strict";
import { adminRouteState, customerGuestRedirectPath, customerLoginHref, customerRouteState, sharesCookieHost } from "./protectedRoute.ts";
import { readFileSync } from "node:fs";
import { join } from "node:path";

test("customer account route states distinguish boot, authorization, guest, and API failure", () => {
  assert.equal(customerRouteState({ isPending: true, isLoggedIn: false, hasError: false }), "loading");
  assert.equal(customerRouteState({ isPending: false, isLoggedIn: true, hasError: false }), "authorized");
  assert.equal(customerRouteState({ isPending: false, isLoggedIn: false, hasError: true, errorStatus: 401 }), "unauthorized");
  assert.equal(customerRouteState({ isPending: false, isLoggedIn: false, hasError: false }), "unauthorized");
  assert.equal(customerRouteState({ isPending: false, isLoggedIn: false, hasError: true, errorStatus: 503 }), "error");
  assert.equal(customerRouteState({ isPending: false, isLoggedIn: false, hasError: true }), "error");
  assert.equal(customerRouteState({ isPending: false, isLoggedIn: false, hasError: true, errorStatus: 403 }), "forbidden");
});

test("admin route states reject guest/customer sessions and expose retry on transient bootstrap failures", () => {
  assert.equal(adminRouteState({ isPending: true, isLoggedIn: false, hasError: false }), "loading");
  assert.equal(adminRouteState({ isPending: false, isLoggedIn: true, hasError: false }), "authorized");
  assert.equal(adminRouteState({ isPending: false, isLoggedIn: false, hasError: true, errorStatus: 401 }), "unauthorized");
  assert.equal(adminRouteState({ isPending: false, isLoggedIn: false, hasError: true, errorStatus: 403 }), "forbidden");
  assert.equal(adminRouteState({ isPending: false, isLoggedIn: false, hasError: true, errorStatus: 503 }), "error");
});

test("guest redirect preserves nested destination and query while blocking protocol-relative redirects", () => {
  assert.equal(customerLoginHref("/account/orders/42", "?tab=history"), "/account/login?callbackUrl=%2Faccount%2Forders%2F42%3Ftab%3Dhistory");
  assert.equal(customerLoginHref("//attacker.example"), "/account/login");
  assert.equal(customerLoginHref("/account"), "/account/login");
  assert.equal(customerLoginHref("/account", "?tab=orders"), "/account/login");
});

test("a guest account request redirects directly without callbackUrl, independent of /users/me", () => {
  assert.equal(customerGuestRedirectPath(), "/account/login");
  assert.equal(customerGuestRedirectPath(undefined, undefined), "/account/login");
  assert.equal(customerGuestRedirectPath("customer-access"), null);
  assert.equal(customerGuestRedirectPath(undefined, "customer-refresh"), null);

  const proxy = readFileSync(join(process.cwd(), "src/proxy.ts"), "utf8");
  assert.match(proxy, /matcher: \["\/admin\/:path\*", "\/login", "\/account\/:path\*"\]/);
  assert.match(proxy, /customerGuestRedirectPath\([\s\S]*?AUTH_COOKIES\.customer\.access[\s\S]*?AUTH_COOKIES\.customer\.refresh[\s\S]*?NextResponse\.redirect\(new URL\(loginPath, request\.url\)\)/);
  const customerGate = proxy.match(/if \(context === "customer"\) \{([\s\S]*?)\n    \} else/);
  assert.ok(customerGate);
  assert.doesNotMatch(customerGate[1], /callbackUrl|users\/me|fetch\(/);
});

test("admin redirect remains isolated and keeps its existing same-origin cookie check", () => {
  const proxy = readFileSync(join(process.cwd(), "src/proxy.ts"), "utf8");
  assert.match(proxy, /apiOrigin === request\.nextUrl\.origin/);
  assert.match(proxy, /AUTH_COOKIES\.admin\.access/);
  assert.match(proxy, /new URL\("\/login", request\.url\)[\s\S]*?searchParams\.set\("callbackUrl"/);
  assert.equal(customerGuestRedirectPath(undefined, undefined), "/account/login");
});

test("customer guests are redirected by the Next proxy before account layout content renders", () => {
  assert.equal(sharesCookieHost("http://localhost:4000", "http://localhost:3000"), true);
  assert.equal(sharesCookieHost("https://api.example.test", "https://shop.example.test"), false);
  assert.equal(sharesCookieHost("not-an-origin", "http://localhost:3000"), false);

  const proxy = readFileSync(join(process.cwd(), "src/proxy.ts"), "utf8");
  assert.match(proxy, /context === "customer"[\s\S]*?customerGuestRedirectPath/);
  assert.match(proxy, /canReadAuthCookie && !accessCookie/); // admin behavior remains unchanged
});
