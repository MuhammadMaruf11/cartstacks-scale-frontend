import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const root = process.cwd();
const appRoot = join(root, "src", "app", "admin");
const sidebar = readFileSync(join(appRoot, "_components", "constant", "adminSidebarData.tsx"), "utf8");
const paths = [...sidebar.matchAll(/path:\s*["'](\/admin(?:\/[^"']*)?)["']/g)].map((match) => match[1]);

function pageFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = join(directory, entry.name);
    if (entry.isDirectory()) return pageFiles(full);
    return entry.isFile() && entry.name === "page.tsx" ? [full] : [];
  });
}

function routeFor(file) {
  const parts = relative(appRoot, file).split(sep).slice(0, -1).filter((part) => !/^\(.+\)$/.test(part));
  return `/admin${parts.length ? `/${parts.join("/")}` : ""}`;
}

const routes = new Set(pageFiles(appRoot).map(routeFor));
// Sidebar group headings are not navigable destinations; when the rail is
// collapsed, the component links to that group's first child instead.
const groupPaths = new Set(["/admin/inventory", "/admin/sales", "/admin/settings"]);

test("every admin sidebar destination resolves to an existing page route", () => {
  assert.ok(paths.length > 0, "sidebar destinations were not discovered");
  const missing = [...new Set(paths)].filter((path) => !groupPaths.has(path) && !routes.has(path));
  assert.deepEqual(missing, []);
});

test("admin route inventory includes dashboard, catalog, sales, customers, and settings", () => {
  for (const path of ["/admin/dashboard", "/admin/products/list", "/admin/sales/orders", "/admin/customers", "/admin/settings/accounts"]) {
    assert.ok(routes.has(path), `missing admin route ${path}`);
  }
});

test("new foundation settings destinations are declared once in the sidebar", () => {
  assert.equal(paths.filter((path) => path === "/admin/settings/platform-features").length, 1);
  assert.equal(paths.filter((path) => path === "/admin/settings/integration-credentials").length, 1);
});

test("admin shell gates the route tree on the admin session and provides a retry for bootstrap failures", () => {
  const shell = readFileSync(join(appRoot, "AdminShell.tsx"), "utf8");
  assert.match(shell, /useAdminSession\(\)/);
  assert.match(shell, /session\.isLoggedIn/);
  assert.match(shell, /session\.refetch\(\)/);
  assert.match(shell, /Retry permission lookup/);
  const login = readFileSync(join(root, "src", "app", "(auth)", "login", "_hooks", "useLogin.ts"), "utf8");
  assert.match(login, /safeAuthCallbackUrl\(searchParams\.get\(["']callbackUrl["']\),\s*["']admin["']\)/);
  const adminLoginPage = readFileSync(join(root, "src", "app", "(auth)", "login", "page.tsx"), "utf8");
  const customerLoginPage = readFileSync(join(root, "src", "app", "(pages)", "account", "login", "page.tsx"), "utf8");
  assert.match(adminLoginPage, /useAdminSession\(\)/);
  assert.match(adminLoginPage, /router\.replace\(safeAuthCallbackUrl/);
  assert.match(customerLoginPage, /useCustomerSession\(\)/);
  assert.match(customerLoginPage, /router\.replace\(safeAuthCallbackUrl/);
});
