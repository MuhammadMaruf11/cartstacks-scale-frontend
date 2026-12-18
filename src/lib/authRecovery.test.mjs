import test from "node:test";
import assert from "node:assert/strict";
import { safeAuthCallbackUrl } from "./safeRedirect.ts";
import { adminRouteState, customerRouteState } from "./protectedRoute.ts";
import { authLoginFailureMessage } from "./authMessages.ts";
import { readFileSync } from "node:fs";
import { join } from "node:path";

test("customer and admin callback destinations stay in their own protected area", () => {
  assert.equal(safeAuthCallbackUrl("/account/orders/7?tab=history", "customer"), "/account/orders/7?tab=history");
  assert.equal(safeAuthCallbackUrl("/checkout", "customer"), "/checkout");
  assert.equal(safeAuthCallbackUrl("/admin/settings", "admin"), "/admin/settings");
  assert.equal(safeAuthCallbackUrl("/admin/settings", "customer"), "/account");
  assert.equal(safeAuthCallbackUrl("/account", "admin"), "/admin/dashboard");
  assert.equal(safeAuthCallbackUrl("/account/login", "customer"), "/account");
});

test("401 is guest, 403 is forbidden, and transient failures remain retryable", () => {
  assert.equal(customerRouteState({ isPending: false, isLoggedIn: false, hasError: true, errorStatus: 401 }), "unauthorized");
  assert.equal(adminRouteState({ isPending: false, isLoggedIn: false, hasError: true, errorStatus: 403 }), "forbidden");
  assert.equal(customerRouteState({ isPending: false, isLoggedIn: false, hasError: true, errorStatus: 503 }), "error");
  assert.equal(adminRouteState({ isPending: false, isLoggedIn: false, hasError: true }), "error");
});

test("login failures are role-specific and user-friendly without raw API or network text", () => {
  assert.equal(authLoginFailureMessage({ response: { status: 401 }, message: "Request failed with status code 401" }, "customer"), "Invalid email or password.");
  assert.equal(authLoginFailureMessage({ response: { status: 403, data: { message: "ROLE_NOT_ALLOWED" } } }, "admin"), "This account cannot sign in to the admin area.");
  assert.equal(authLoginFailureMessage(new Error("Network Error"), "customer"), "We couldn't reach the sign-in service. Check your connection and try again.");
  assert.equal(authLoginFailureMessage({ response: { status: 503, data: { message: "database password rejected" } } }, "admin"), "Sign-in is temporarily unavailable. Please try again shortly.");
});

test("successful cookie login does not trigger redundant profile bootstrap and protected layout owns guest redirect", () => {
  const root = process.cwd();
  const customerSession = readFileSync(join(root, "src/hooks/useCustomerSession.ts"), "utf8");
  const accountAuth = readFileSync(join(root, "src/hooks/useAccountAuth.ts"), "utf8");
  const googleCallback = readFileSync(join(root, "src/app/(pages)/account/google/callback/page.tsx"), "utf8");
  const pageGuard = readFileSync(join(root, "src/hooks/useRequireCustomerAuth.ts"), "utf8");
  assert.doesNotMatch(customerSession + accountAuth + googleCallback, /customer-session-changed|notifyCustomerSessionChanged/);
  assert.doesNotMatch(googleCallback, /accountService\.getProfile/);
  assert.match(googleCallback, /router\.replace\(returnTo\)/);
  assert.doesNotMatch(pageGuard, /router\.replace|window\.location/);
  assert.match(accountAuth, /queryClient\.setQueryData\(\["account", "profile"\], data\)/);
  assert.match(pageGuard, /session\.isLoading/);
});

test("Phase 09 launcher and isolated API use localhost origins consistently", () => {
  const root = process.cwd();
  const launcher = readFileSync(join(root, "scripts/start-phase09-verification.cmd"), "utf8");
  const compose = readFileSync(join(root, "../backend-codex/docker-compose.backup-verification.yml"), "utf8");
  const restoreEnv = readFileSync(join(root, "../backend-codex/.env.backup-restore-verification.example"), "utf8");
  assert.match(launcher, /NEXT_PUBLIC_BASE_URL=http:\/\/localhost:4000/);
  assert.match(launcher, /NEXT_PRIVATE_BASE_URL=http:\/\/localhost:4000/);
  assert.match(launcher, /--hostname localhost --port 3000/);
  assert.doesNotMatch(launcher, /127\.0\.0\.1|localhost:4400/);
  assert.doesNotMatch(compose, /localhost:4400/);
  assert.doesNotMatch(compose, /verification-backend|bikubuy_backup_verify_api/);
  assert.match(compose, /127\.0\.0\.1:45431:5432/);
  assert.match(compose, /127\.0\.0\.1:45432:5432/);
  assert.equal((compose.match(/image: postgres:16-alpine/g) ?? []).length, 2);
  assert.match(restoreEnv, /RESTORE_TEST_MARKER=bikubuy-disposable-restore-env-v1/);
  assert.match(restoreEnv, /@localhost:45432\/postgres/);
  assert.match(restoreEnv, /RESTORE_TEST_ALLOWED_TARGETS=localhost:45432/);
});

test("expired refresh redirects only protected pages and the transport retries each request at most once", () => {
  const root = process.cwd();
  const transport = readFileSync(join(root, "src/lib/axios.ts"), "utf8");
  assert.match(transport, /original\._retry/);
  assert.match(transport, /sessionApi\.post\(endpoints\.auth\.refreshToken/);
  assert.match(transport, /apiErrorCode\(error\) !== "AUTH_SESSION_MISSING"/);
  assert.match(transport, /pathname\.startsWith\("\/admin"\)/);
  assert.match(transport, /pathname === "\/account" \|\| pathname\.startsWith\("\/account\/"\)/);
  assert.match(transport, /params\.set\("session", reason\)/);
  assert.doesNotMatch(transport, /Authorization\s*:/);
});
