import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  authContextFromHeaders,
  authContextHeaders,
  coordinateRefresh,
  getCsrfToken,
  invalidateCsrfToken,
  isUnsafeMethod,
  resetAuthTransportForTests,
} from "./authTransport.ts";
import { clearAuthContextQueries } from "./authSessionState.ts";

const source = (file) => readFileSync(join(process.cwd(), "src", file), "utf8");

test("safe methods do not require CSRF while mutations do", () => {
  for (const method of ["GET", "HEAD", "OPTIONS"]) assert.equal(isUnsafeMethod(method), false);
  for (const method of ["POST", "PUT", "PATCH", "DELETE"]) assert.equal(isUnsafeMethod(method), true);
});

test("context headers stay explicit and contain no bearer credential", () => {
  assert.deepEqual(authContextHeaders("admin", "csrf-value"), {
    "X-Auth-Context": "admin",
    "X-CSRF-Token": "csrf-value",
  });
  assert.deepEqual(authContextHeaders("customer"), { "X-Auth-Context": "customer" });
});

test("normalized Axios headers retain the caller's explicit context", () => {
  assert.equal(authContextFromHeaders({ "x-auth-context": "admin" }, "customer"), "admin");
  assert.equal(authContextFromHeaders({ get: (name) => name.toLowerCase() === "x-auth-context" ? "customer" : undefined }, "admin"), "customer");
  assert.equal(authContextFromHeaders({}, "admin"), "admin");
});

test("CSRF bootstrap is credentialed, cached only in memory, and can be renewed", async () => {
  resetAuthTransportForTests();
  const calls = [];
  const fetcher = async (url, init) => {
    calls.push({ url, init });
    return new Response(JSON.stringify({ data: { csrfToken: `csrf-${calls.length}` } }), { status: 200 });
  };
  assert.equal(await getCsrfToken("https://api.example", fetcher), "csrf-1");
  assert.equal(await getCsrfToken("https://api.example", fetcher), "csrf-1");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.example/v1/auth/csrf");
  assert.equal(calls[0].init.credentials, "include");
  assert.equal(calls[0].init.cache, "no-store");
  invalidateCsrfToken();
  assert.equal(await getCsrfToken("https://api.example", fetcher), "csrf-2");
});

test("concurrent refreshes in the same context share one promise; admin and customer stay separate", async () => {
  resetAuthTransportForTests();
  let release;
  const hold = new Promise((resolve) => { release = resolve; });
  let adminCalls = 0;
  let customerCalls = 0;
  const admin = () => { adminCalls += 1; return hold; };
  const customer = async () => { customerCalls += 1; };
  const first = coordinateRefresh("admin", admin);
  const second = coordinateRefresh("admin", admin);
  const third = coordinateRefresh("customer", customer);
  await third;
  assert.equal(adminCalls, 1);
  assert.equal(customerCalls, 1);
  release();
  await Promise.all([first, second]);
});

test("refresh failure in one auth context preserves the other context query", () => {
  const queries = new Map([["account", { queryKey: ["account", "profile"] }], ["admin", { queryKey: ["auth-session", "admin"] }]]);
  const data = new Map();
  const client = {
    removeQueries: ({ predicate }) => { for (const [key, query] of queries) if (predicate(query)) queries.delete(key); },
    setQueryData: (key, value) => data.set(JSON.stringify(key), value),
  };
  clearAuthContextQueries(client, "customer");
  assert.ok(queries.has("admin"));
  assert.equal(data.get(JSON.stringify(["account", "profile"])), null);
});

test("browser lock serializes refresh work across tabs when available", async () => {
  resetAuthTransportForTests();
  const names = [];
  const locks = { request: async (name, callback) => { names.push(name); return callback(); } };
  let calls = 0;
  await coordinateRefresh("customer", async () => { calls += 1; }, locks);
  assert.deepEqual(names, ["bikubuy-auth-refresh-customer"]);
  assert.equal(calls, 1);
});

test("auth clients use cookies and never inject or persist access/refresh token values", () => {
  const axios = source("lib/axios.ts");
  const tokens = source("lib/authTokens.ts");
  const account = source("services/accountService.ts");
  const authHooks = source("hooks/useAccountAuth.ts");
  assert.match(axios, /withCredentials:\s*true/);
  assert.doesNotMatch(axios, /Authorization|Bearer\s|localStorage|sessionStorage/);
  assert.doesNotMatch(tokens, /Cookies\.(?:get|set|remove)|document\.cookie|localStorage|sessionStorage/);
  assert.doesNotMatch(account + authHooks, /Cookies\.(?:get|set|remove)|accessToken|refreshToken|localStorage|sessionStorage/);
});

test("login, registration, refresh and logout use credentialed cookie requests with no refresh body", () => {
  const axios = source("lib/axios.ts");
  const accounts = source("services/accountService.ts");
  const adminAuth = source("app/(auth)/login/_services/authService.ts");
  assert.match(axios, /sessionApi\.post\(endpoints\.auth\.refreshToken,\s*undefined/);
  assert.match(axios, /withCredentials:\s*true/);
  assert.doesNotMatch(accounts, /refreshToken\s*:/);
  assert.doesNotMatch(adminAuth, /Authorization|Bearer\s/);
});

test("event streams and protected exports authenticate without URL credentials", () => {
  const streams = source("hooks/useNotificationStream.ts") + source("hooks/useCampaignLive.ts");
  const invoice = source("services/paymentsInvoicesService.ts");
  const print = source("services/invoiceExportService.ts") + source("services/orderPdfExportService.ts");
  const adminUpload = source("app/admin/_components/common/RichTextEditor.tsx");
  assert.match(streams, /credentials:\s*["']include["']/);
  assert.doesNotMatch(streams + invoice + print, /Authorization\s*:|Bearer\s|pdf-token|downloadByToken/);
  assert.match(invoice, /responseType:\s*["']blob["']/);
  assert.match(adminUpload, /getCsrfToken/);
  assert.match(adminUpload, /authContextHeaders\(["']admin/);
});

test("Google callback trusts the backend cookie exchange and leaves profile loading to the destination", () => {
  const callback = source("app/(pages)/account/google/callback/page.tsx");
  assert.match(callback, /cookieAuth/);
  assert.match(callback, /router\.replace\(returnTo\)/);
  assert.doesNotMatch(callback, /getProfile|bootstrap/i);
  assert.doesNotMatch(callback, /params\.get\(["'](?:ticket|google_link)|accessToken|refreshToken|Authorization/);
});

test("authentication-critical requests have a bounded timeout and a recoverable UI state", () => {
  const transport = source("lib/authTransport.ts");
  const account = source("services/accountService.ts");
  const auth = source("services/authService.ts");
  const layout = source("app/(pages)/account/layout.tsx");
  assert.match(transport, /AUTH_REQUEST_TIMEOUT_MS\s*=\s*15_000/);
  assert.match(transport, /AbortSignal\.timeout\(AUTH_REQUEST_TIMEOUT_MS\)/);
  assert.match(account, /timeout:\s*AUTH_REQUEST_TIMEOUT_MS/);
  assert.match(auth, /timeout:\s*AUTH_REQUEST_TIMEOUT_MS/);
  assert.match(layout, /routeState === "error"/);
  assert.match(layout, /session\.refetch\(\)/);
});

test("a guest missing-refresh response does not clear either context", () => {
  const axios = source("lib/axios.ts");
  assert.match(axios, /apiErrorCode\(error\) !== ["']AUTH_SESSION_MISSING["']/);
});

test("credential success is completed from the role-checked login response", () => {
  const admin = source("app/(auth)/login/_hooks/useLogin.ts");
  const customer = source("hooks/useAccountAuth.ts");
  assert.match(admin, /adminLogin\(credentials\)/);
  assert.doesNotMatch(admin, /getAuthSession/);
  assert.match(admin, /SUPER_ADMIN.*ADMIN.*STAFF/);
  assert.match(customer, /customerSessionFromLogin\(await accountService\.login/);
  assert.match(customer, /customerSessionFromLogin\(await accountService\.register/);
  assert.match(customer, /user\.role !== "CUSTOMER"/);
  assert.doesNotMatch(customer, /bootstrapCustomerSession/);
});
