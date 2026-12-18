import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const navbar = read("src/app/admin/_components/common/AdminNavbar.tsx");
const sidebar = read("src/app/admin/_components/common/AdminSidebar.tsx");
const sidebarData = read("src/app/admin/_components/constant/adminSidebarData.tsx");
const profilePage = read("src/app/admin/settings/profile/page.tsx");

test("navbar identity comes from the authenticated admin session", () => {
  assert.match(navbar, /useAdminSession\(\)/);
  assert.match(navbar, /adminUser\?\.name\s*\|\|\s*adminUser\?\.email/);
  assert.match(navbar, /customerAvatarSrc\(adminUser\?\.image\s*\?\?\s*null\)/);
  assert.doesNotMatch(navbar, /accountService\.getProfile\(\)/);
});

test("profile settings menu is available to dashboard roles and uses the existing settings route", () => {
  assert.match(navbar, /key: "profile-settings"/);
  assert.match(navbar, /router\.push\("\/admin\/settings\/profile"\)/);
  assert.doesNotMatch(sidebarData, /name: "My Profile"/);
  assert.match(sidebar, /!item\.superAdminOnly\s*\|\|\s*adminUser\?\.role === "SUPER_ADMIN"/);
});

test("account dropdown remains available on mobile and the avatar falls back after image failure", () => {
  assert.match(navbar, /<button\s+type="button"\s+aria-label=\{`Account menu/);
  assert.match(navbar, /<Avatar[\s\S]*?src=\{!avatarFailed\s*\?\s*avatarSrc\s*:\s*undefined\}/);
  assert.match(navbar, /onError=\{\(\) => \{\s*setFailedAvatarSrc\(avatarSrc \?\? null\);\s*return false;/);
  assert.match(navbar, /customerInitials\(adminUser\.name\)/);
  assert.match(sidebar, /isMobileNavOpen[\s\S]*visibleSidebarData[\s\S]*map\(/);
});

test("profile edits refresh the identity cache for this authenticated user", () => {
  assert.match(profilePage, /\["admin", "me", session\.user\?\.id\]/);
  assert.match(profilePage, /invalidateQueries\(\{\s*queryKey: \["auth-session", "admin"\]/);
  assert.match(profilePage, /queryFn: accountService\.getDashboardProfile/);
});
