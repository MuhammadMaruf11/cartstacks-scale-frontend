// MINI PHASE 00F (frontend) - Admin Customer List / Details: image, name, phone, e-mail.
//   node --experimental-strip-types --test tests/p00f/admin-customer-info.test.mjs
// [EXECUTED] the pure display rules in src/lib/customerOrders.ts run under node.
// [SOURCE-LEVEL] the React pages are pinned by reading them. node_modules (react / antd / next) is not installed in the sandbox, so
// NOTHING was rendered, clicked or type-checked: "list displays image/name/phone/email" is proven for the data rules, and only
// pattern-checked for the JSX.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const H = await import("../../src/lib/customerOrders.ts");
const src = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const LIST = src("src/app/admin/customers/page.tsx");
const DETAIL = src("src/app/admin/customers/[id]/page.tsx");
const AVATAR = src("src/app/admin/customers/_components/CustomerAvatar.tsx");
const GOOGLE_PIC = "https://lh3.googleusercontent.com/a/ACg8oc-photo=s96-c";
const CLOUD_PIC = "https://res.cloudinary.com/demo/image/upload/v1/ecommerce/customer-profiles/mine.png";

test("[EXECUTED] full customer -> image, name, phone, e-mail exactly as stored (trimmed)", () => {
  const id = H.customerIdentity({ name: "  Rahim Uddin ", phone: " 01712345678 ", email: "rahim@example.com", image: GOOGLE_PIC });
  assert.deepEqual(id, { name: "Rahim Uddin", initials: "RU", avatarSrc: GOOGLE_PIC, phone: "01712345678", email: "rahim@example.com" });
  assert.equal(H.customerIdentity({ name: "A", image: CLOUD_PIC }).avatarSrc, CLOUD_PIC);
  assert.equal(H.customerAvatarSrc("/uploads/me.png"), "/uploads/me.png");
});

test("[EXECUTED] missing image -> no src, so the initials avatar is shown; unsafe / junk image values are never used as a src", () => {
  for (const bad of [undefined, null, "", "   ", "javascript:alert(1)", "data:image/png;base64,AAAA", "//evil.example/a.png", "ftp://x/y.png", "not a url", "/a b.png", `https://x.example/${"a".repeat(2100)}`]) {
    assert.equal(H.customerAvatarSrc(bad), undefined, String(bad).slice(0, 30));
  }
  const id = H.customerIdentity({ name: "Karim Hossain", email: "k@x.com", image: null });
  assert.equal(id.avatarSrc, undefined);
  assert.equal(id.initials, "KH");
});

test("[EXECUTED] missing phone / e-mail / name display safely (null -> placeholder in the UI, never 'undefined' or a crash)", () => {
  for (const c of [undefined, null, {}, { name: null, phone: null, email: null }, { name: "  ", phone: "  ", email: " " }]) {
    const id = H.customerIdentity(c);
    assert.equal(id.phone, null);
    assert.equal(id.email, null);
    assert.equal(id.name, "Unnamed customer");
    assert.equal(id.initials, "?");
    assert.equal(id.avatarSrc, undefined);
  }
  assert.equal(H.customerIdentity({ name: "Solo", phone: null, email: "s@x.com" }).phone, null);
  assert.equal(H.customerIdentity({ name: "Solo", phone: "017", email: null }).email, null);
});

test("[EXECUTED] list row and details give identical values for the same record (consistency)", () => {
  const record = { id: "u1", name: "Rahim Uddin", phone: "01712345678", email: "rahim@example.com", image: GOOGLE_PIC, address: "x", orderCount: 3 };
  assert.deepEqual(H.customerIdentity(record), H.customerIdentity({ ...record, totalOrders: 3, completedOrders: 1, totalSpending: 10 }));
});

test("[SOURCE-LEVEL] list: avatar + name, phone and e-mail columns with placeholders, from the existing single list request", () => {
  for (const key of ['title: "Customer"', 'title: "Phone"', 'title: "Email"']) assert.ok(LIST.includes(key), key);
  assert.match(LIST, /<CustomerAvatar customer=\{r\} size=\{40\}/);
  assert.match(LIST, /customerIdentity\(r\)/);
  assert.match(LIST, /No phone/);
  assert.match(LIST, /No email/);
  assert.match(LIST, /truncate/, "long names / e-mails are truncated, with a title tooltip");
  assert.match(LIST, /scroll=\{\{ x: "max-content" \}\}/, "horizontal scroll keeps the table usable on a phone");
  assert.equal((LIST.match(/useCustomers\(/g) ?? []).length, 1, "one list query; no per-row fetching");
  assert.doesNotMatch(LIST, /useCustomerDetail|customersService|clientApi|axios|fetch\(/, "no extra requests per row");
});

test("[SOURCE-LEVEL] list keeps pagination, search, sort, has-orders filter and the order-count link", () => {
  assert.match(LIST, /pagination=\{\{[\s\S]*current: page[\s\S]*pageSize: limit[\s\S]*total,[\s\S]*onChange: setPage/);
  assert.match(LIST, /<Input\.Search[\s\S]*placeholder="Search by name, email, or phone"/);
  assert.match(LIST, /sorter: true/);
  assert.match(LIST, /extra\?\.action !== "sort"/);
  assert.match(LIST, /hasOrders/);
  assert.match(LIST, /title: "Orders"/);
  assert.match(LIST, /title: "Completed"/);
  assert.match(LIST, /title: "Total Spending"/);
  assert.match(LIST, /customerOrdersHref\(r\.id\)/);
  assert.match(LIST, /e\.stopPropagation\(\)/);
  assert.match(LIST, /router\.push\(`\/admin\/customers\/\$\{record\.id\}`\)/);
  assert.match(LIST, /hasPermission\("orders\.view"\)/);
});

test("[SOURCE-LEVEL] details: large avatar, name, e-mail and phone with placeholders; history, filters and pagination untouched", () => {
  assert.match(DETAIL, /<CustomerAvatar customer=\{customer\} size=\{72\}/);
  assert.match(DETAIL, /customerIdentity\(customer\)/);
  assert.match(DETAIL, /identity\.name/);
  assert.match(DETAIL, /mailto:\$\{identity\.email\}/);
  assert.match(DETAIL, /tel:/);
  assert.match(DETAIL, /No email/);
  assert.match(DETAIL, /No phone/);
  assert.match(DETAIL, /column=\{\{ xs: 1, sm: 2 \}\}/, "summary grid collapses to one column on phones");
  assert.equal((DETAIL.match(/useCustomerDetail\(/g) ?? []).length, 1);
  assert.match(DETAIL, /useCustomerOrders\(/);
  assert.match(DETAIL, /enabled: !!customer && canViewOrders/);
  assert.match(DETAIL, /id="orders"/);
  for (const t of ['"Order No"', '"Payment"', '"Due"', '"Courier"']) assert.ok(DETAIL.includes(`title: ${t}`), t);
  for (const t of ["Total Orders", "Completed Orders", "Total Spending", "Registered", "Address"]) assert.ok(DETAIL.includes(t), t);
  assert.match(DETAIL, /pagination=\{\{/);
});

test("[SOURCE-LEVEL] shared avatar: image src or initials fallback; one component for list and details", () => {
  assert.match(AVATAR, /src=\{id\.avatarSrc\}/);
  assert.match(AVATAR, /\{id\.initials\}/);
  assert.match(AVATAR, /customerIdentity\(customer\)/);
  assert.match(LIST, /from "\.\/_components\/CustomerAvatar"/);
  assert.match(DETAIL, /from "\.\.\/_components\/CustomerAvatar"/);
});

test("[SOURCE-LEVEL] scope: no API / hook / service / endpoint change, no auth or storage code in the customer pages", () => {
  assert.match(src("src/lib/endpoints.ts"), /list: "\/v1\/customers"/);
  assert.match(src("src/services/customersService.ts"), /getAll[\s\S]*getById[\s\S]*getOrders/);
  assert.doesNotMatch(LIST + DETAIL + AVATAR, /localStorage|sessionStorage|oauth/i);
});
