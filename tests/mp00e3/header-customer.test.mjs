// MINI PHASE 00E3 - storefront header: customer name + profile image.
//   node --import ./tests/mp00e3/register-ts-resolver.mjs --test tests/mp00e3/header-customer.test.mjs
//   [EXECUTED]     the real src/lib/headerCustomer.ts (+ 00E2 cache updater) run under node
//   [SOURCE-LEVEL] React wiring / markup pinned by reading the source. There is NO node_modules, browser, `next build`, or backend in
//                  the sandbox: the header is never rendered, no layout is measured, no request is made.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { headerCustomerView, HEADER_ACCOUNT_FALLBACK_LABEL } from "../../src/lib/headerCustomer.ts";
import { withUploadedImage } from "../../src/lib/customerProfileImage.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const code = (t) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const header = code(read("src/components/common/Header/index.tsx"));
const avatar = code(read("src/components/common/Header/HeaderAccountAvatar.tsx"));
const norm = (s) => s.replace(/\s+/g, " ");
const profile = (o = {}) => ({ success: true, data: { id: "u1", name: "Ann Rahman", email: "a@x.com", image: "https://cdn.example/ann.png", ...o } });

// ---------------------------------------------------------------- logged-in name + image
test("[EXECUTED] logged-in customer: the real name replaces the generic label", () => {
  const v = headerCustomerView(profile(), "u1");
  assert.equal(v.label, "Ann Rahman");
  assert.equal(v.hasName, true);
});
test("[EXECUTED] logged-in customer: the profile image is returned (wrapped and bare cache shapes)", () => {
  assert.equal(headerCustomerView(profile(), "u1").image, "https://cdn.example/ann.png");
  assert.equal(headerCustomerView({ id: "u1", name: "Ann", image: "https://cdn.example/b.png" }, "u1").image, "https://cdn.example/b.png");
});
test("[EXECUTED] name is tidied (whitespace) and never breaks: blank / missing / non-string -> 'My Account'", () => {
  assert.equal(headerCustomerView(profile({ name: "  Ann \n  Rahman " }), "u1").label, "Ann Rahman");
  for (const name of ["", "   ", null, undefined, 42, {}]) {
    const v = headerCustomerView(profile({ name }), "u1");
    assert.equal(v.label, HEADER_ACCOUNT_FALLBACK_LABEL);
    assert.equal(v.hasName, false);
  }
  assert.equal(HEADER_ACCOUNT_FALLBACK_LABEL, "My Account");
});

// ---------------------------------------------------------------- missing / broken image
test("[EXECUTED] missing / unusable image -> null (default avatar); name still shown", () => {
  for (const image of [null, undefined, "", "   ", 5, "javascript:alert(1)", "data:text/html,x", "/relative.png"]) {
    const v = headerCustomerView(profile({ image }), "u1");
    assert.equal(v.image, null, String(image));
    assert.equal(v.label, "Ann Rahman");
  }
});
test("[EXECUTED] profile not loaded yet / failed / garbage -> safe fallback, nothing throws", () => {
  for (const res of [undefined, null, "x", 5, {}, { data: null }, { data: [] }]) {
    const v = headerCustomerView(res, "u1");
    assert.equal(v.label, "My Account");
    assert.equal(v.image, null);
  }
});
test("[EXECUTED] a profile cached for a DIFFERENT customer is never shown (cache key is not per customer)", () => {
  const v = headerCustomerView(profile({ id: "someone-else", name: "Previous Person" }), "u1");
  assert.deepEqual(v, { label: "My Account", hasName: false, image: null });
  // unknown session id (cannot compare) still shows the profile that was loaded with this session's token
  assert.equal(headerCustomerView(profile(), null).label, "Ann Rahman");
});
test("[SOURCE-LEVEL] broken image: onError switches to the existing account icon; a new URL gets a fresh attempt", () => {
  assert.match(avatar, /onError=\{\(\) => setBrokenSrc\(image\)\}/);
  assert.match(avatar, /if \(image && image !== brokenSrc\)/);
  assert.match(avatar, /<MdAccountCircle aria-hidden="true" className=\{iconClass\} \/>/);
  assert.match(avatar, /referrerPolicy="no-referrer"/);
});

// ---------------------------------------------------------------- updated image after 00E2
test("[EXECUTED] after the 00E2 upload updates the shared cache, the header view shows the NEW image with no re-login", () => {
  const cached = profile({ image: null });
  assert.equal(headerCustomerView(cached, "u1").image, null);
  const afterUpload = withUploadedImage(cached, { data: { id: "u1", name: "Ann Rahman", image: "https://cdn.example/new.png" } });
  const v = headerCustomerView(afterUpload, "u1");
  assert.equal(v.image, "https://cdn.example/new.png");
  assert.equal(v.label, "Ann Rahman");
  // replacing an existing image
  assert.equal(headerCustomerView(withUploadedImage(afterUpload, { data: { image: "https://cdn.example/newer.png" } }), "u1").image, "https://cdn.example/newer.png");
});
test("[SOURCE-LEVEL] header and the 00E2 upload share ONE query: same key, no new request, no new state", () => {
  const hook = code(read("src/hooks/useAccountAuth.ts"));
  assert.match(hook, /useMyProfile = [\s\S]*?queryKey: \["account", "profile"\]/);
  assert.match(hook, /qc\.setQueryData\(\["account", "profile"\], \(old: unknown\) => withUploadedImage\(old, response\)\)/);
  assert.match(header, /useMyProfile\(\{ enabled: showCustomer \}\)/);
  assert.ok(!/useState<[^>]*(profile|customer|image)/i.test(header)); // no duplicated profile state in the header
  assert.ok(!/clientApi|accountService|axios|fetch\(/.test(header)); // header makes no request of its own
  assert.ok(!/queryKey/.test(header));
});
test("[SOURCE-LEVEL] the profile is requested only for a logged-in customer session on the client (customer cookie, not admin)", () => {
  assert.match(header, /const showCustomer = isClient && isLoggedIn;/);
  assert.match(header, /const \{ isLoggedIn, customerId \} = useCustomerSession\(\);/);
  const sess = code(read("src/lib/customerSession.ts"));
  assert.match(sess, /CUSTOMER_ACCESS_TOKEN/); // customer cookie only; staff/admin tokens never enable this
  assert.match(header, /headerCustomerView\(profileRes, customerId\)/);
});

// ---------------------------------------------------------------- logged-out unchanged
test("[SOURCE-LEVEL] logged-out header is unchanged: 'Sign in', same link target, same icon, no profile request", () => {
  const h = norm(header);
  assert.match(h, /\{customer \? customer\.label : "Sign in"\}/);
  assert.match(h, /const customer = showCustomer \? headerCustomerView\(profileRes, customerId\) : null;/);
  assert.match(h, /title=\{customer\?\.hasName \? customer\.label : "My Account"\}/); // logged-out title is still "My Account"
  assert.match(h, /aria-label=\{customer\?\.hasName \? `\$\{customer\.label\} - My account` : "My account"\}/);
  // both links still go to /account
  assert.equal((header.match(/href="\/account"/g) || []).length, 2);
  // logged out => image null => the same MdAccountCircle icon with the same classes as before
  assert.match(h, /iconClass="text-\[28px\] text-primary\/80"/);
  // the old unconditional "My Account" label for logged-in users is gone
  assert.ok(!/isClient && isLoggedIn \? "My Account"/.test(header));
});
test("[SOURCE-LEVEL] the rest of the header is untouched (search, wishlist, cart, nav, mobile menu still present)", () => {
  for (const keep of ["SearchBox", "MobileMenu", "CartDrawer", 'href="/wishlist"', "useWishlistIds", "useCategoryMenu", "NAV_CATEGORY_LIMIT", "Open search"]) {
    assert.ok(header.includes(keep), keep);
  }
});

// ---------------------------------------------------------------- mobile / layout
test("[SOURCE-LEVEL] responsive layout preserved: desktop link md:flex, mobile icon md:hidden, same-size avatar slot, long names truncate", () => {
  const h = norm(header);
  assert.match(h, /className="hidden items-center gap-2 rounded-lg px-2 py-1\.5 [^"]*md:flex"/);
  assert.match(h, /className="rounded-lg p-2 text-2xl [^"]*md:hidden"/);
  assert.match(h, /sizeClass="h-7 w-7"/); // = the 28px icon it replaces
  assert.match(h, /sizeClass="h-6 w-6"[\s\S]{0,40}iconClass=""/); // = the 24px (text-2xl) mobile icon; fallback inherits text-2xl
  assert.match(h, /max-w-\[120px\] truncate[^"]*lg:max-w-\[160px\]/);
  assert.match(h, /flex min-w-0 flex-col/);
  assert.match(avatar, /shrink-0 rounded-full/);
  assert.match(avatar, /object-cover/);
  // the name is NOT added to the mobile bar (it only has the icon, as before) so narrow screens cannot overflow
  const mobile = h.slice(h.indexOf("md:hidden"), h.indexOf('href="/wishlist"'));
  assert.ok(!/customer\.label/.test(mobile.replace(/aria-label=\{[^}]*\}/, "")));
});
test("[SOURCE-LEVEL] scope: no backend/API/Google-sync change, admin header and profile page untouched", () => {
  const files = [header, avatar, code(read("src/lib/headerCustomer.ts"))].join("\n");
  assert.ok(!/google/i.test(files));
  assert.ok(!/\/v1\//.test(files));
  assert.match(read("src/app/(pages)/account/profile/page.tsx"), /<ProfileImageUploader name=\{profile\.name\} image=\{profile\.image\}>/);
});
