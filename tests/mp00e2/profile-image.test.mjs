// MINI PHASE 00E2 - customer profile image UI.
//   node --import ./tests/mp00e2/register-ts-resolver.mjs --test tests/mp00e2/profile-image.test.mjs
//   [EXECUTED]     the real src/lib/customerProfileImage.ts runs under node (validation, upload request, cache update, errors)
//   [SOURCE-LEVEL] React component / hook / page wiring is pinned by reading the source. There is NO node_modules, browser, tsc
//                  for the app, or backend in the sandbox: no component is rendered and no real API is called.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  validateProfileImage, buildProfileImageFormData, postProfileImage, withUploadedImage, imageFromResponse, profileImageErrorMessage,
  PROFILE_IMAGE_ACCEPT, PROFILE_IMAGE_MAX_BYTES, PROFILE_IMAGE_FIELD,
} from "../../src/lib/customerProfileImage.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const code = (t) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const f = (name, type, size) => ({ name, type, size });
const realFile = (name = "me.png", type = "image/png", bytes = 8) => new File([new Uint8Array(bytes)], name, { type });

// ---------------------------------------------------------------- image selection + validation
test("[EXECUTED] selection: every supported format is accepted, up to and including exactly 5 MB", () => {
  for (const t of ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"]) assert.equal(validateProfileImage(f("a", t, 1000)), null, t);
  assert.equal(validateProfileImage(f("a.png", "image/png", PROFILE_IMAGE_MAX_BYTES)), null);
  assert.equal(PROFILE_IMAGE_MAX_BYTES, 5 * 1024 * 1024);
});
test("[EXECUTED] validation errors: unsupported type, empty file, over 5 MB, nothing chosen", () => {
  assert.match(validateProfileImage(f("cv.pdf", "application/pdf", 10)), /not a supported image/);
  assert.match(validateProfileImage(f("x.svg", "image/svg+xml", 10)), /not a supported image/);
  assert.match(validateProfileImage(f("noext", "", 10)), /not a supported image/);
  assert.match(validateProfileImage(f("e.png", "image/png", 0)), /is empty/);
  assert.match(validateProfileImage(f("big.png", "image/png", PROFILE_IMAGE_MAX_BYTES + 1)), /larger than 5 MB/);
  assert.match(validateProfileImage(null), /Choose an image/);
});
test("[SOURCE-LEVEL] the UI limits stay in sync with the shared admin uploader rules and the 00E1 backend (5 MB, same formats)", () => {
  const shared = read("src/lib/imageUpload.ts");
  assert.match(shared, /MAX_IMAGE_MB = 5/);
  for (const t of ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"]) assert.ok(shared.includes(`"${t}"`) && read("src/lib/customerProfileImage.ts").includes(`"${t}"`), t);
  assert.ok(PROFILE_IMAGE_ACCEPT.split(",").length === 5);
});

// ---------------------------------------------------------------- upload request
test("[EXECUTED] upload request: POST to the endpoint, multipart FormData, field name 'file', no user id anywhere", async () => {
  const calls = [];
  const client = { post: async (url, body, config) => { calls.push({ url, body, config }); return { data: { data: { id: "u1", image: "https://cdn/x.png" } } }; } };
  const file = realFile("me.png");
  const out = await postProfileImage(client, "/v1/users/me/image", file);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "/v1/users/me/image");
  assert.ok(calls[0].body instanceof FormData);
  assert.deepEqual([...calls[0].body.keys()], [PROFILE_IMAGE_FIELD]);
  assert.equal(PROFILE_IMAGE_FIELD, "file");
  const sent = calls[0].body.get("file");
  assert.equal(sent.name, "me.png");
  assert.equal(sent.type, "image/png");
  assert.equal(calls[0].config.headers["Content-Type"], "multipart/form-data");
  assert.deepEqual(out, { data: { id: "u1", image: "https://cdn/x.png" } });
  assert.ok(!/\bu1\b|userId/.test(JSON.stringify(calls[0].url)));
  assert.deepEqual([...buildProfileImageFormData(file).keys()], ["file"]);
});
test("[EXECUTED] a failed request rejects (so the UI shows an error) and is not swallowed", async () => {
  const boom = Object.assign(new Error("x"), { response: { status: 422, data: { message: "Validation failed (expected type is /^image\\/(jpeg|png)$/)" } } });
  await assert.rejects(postProfileImage({ post: async () => { throw boom; } }, "/v1/users/me/image", realFile()), boom);
});
test("[SOURCE-LEVEL] endpoint + service use the existing client/endpoint setup (no new axios instance, no hard-coded URL)", () => {
  const ep = code(read("src/lib/endpoints.ts"));
  assert.match(ep, /myImage:\s*"\/v1\/users\/me\/image"/);
  const svc = code(read("src/services/accountService.ts"));
  assert.match(svc, /uploadProfileImage:\s*\(file: File\)\s*=>\s*postProfileImage\(clientApi,\s*endpoints\.users\.myImage,\s*file\)/);
  assert.ok(!/axios\.create/.test(svc));
});

// ---------------------------------------------------------------- successful profile update / cache
test("[EXECUTED] success: cached profile (wrapped) gets the new image immediately; every other field is kept", () => {
  const cached = { success: true, data: { id: "u1", name: "Ann", phone: "017", image: null, addressThanaId: "t" } };
  const next = withUploadedImage(cached, { data: { id: "u1", name: "Ann", image: "https://cdn/new.png" } });
  assert.equal(next.data.image, "https://cdn/new.png");
  assert.equal(next.data.phone, "017");
  assert.equal(next.data.addressThanaId, "t");
  assert.equal(next.success, true);
  assert.equal(cached.data.image, null); // input not mutated
});
test("[EXECUTED] success: bare (unwrapped) cache shape and missing cache are handled; no image in response leaves cache untouched", () => {
  assert.equal(withUploadedImage({ id: "u1", image: "old" }, { image: "new" }).image, "new");
  assert.equal(withUploadedImage(undefined, { data: { image: "new" } }).image, "new");
  const cached = { data: { id: "u1", image: "old" } };
  assert.equal(withUploadedImage(cached, { data: { id: "u1" } }), cached);
  assert.equal(withUploadedImage(cached, null), cached);
  assert.equal(imageFromResponse({ data: { image: "u" } }), "u");
  assert.equal(imageFromResponse({ image: "" }), null);
});
test("[SOURCE-LEVEL] hook updates ['account','profile'] right away, then revalidates; toast + inline success in the component", () => {
  const hook = code(read("src/hooks/useAccountAuth.ts"));
  const body = hook.slice(hook.indexOf("export const useUploadProfileImage"), hook.indexOf("export const useMyDashboard"));
  assert.match(body, /accountService\.uploadProfileImage\(file\)/);
  assert.match(body, /qc\.setQueryData\(\["account", "profile"\], \(old: unknown\) => withUploadedImage\(old, response\)\)/);
  assert.match(body, /qc\.invalidateQueries\(\{ queryKey: \["account", "profile"\] \}\)/);
  assert.match(hook, /queryKey: \["account", "profile"\]/); // same key the profile query uses
});

// ---------------------------------------------------------------- upload failure messages
test("[EXECUTED] failure messages: backend message first; 413 / 401 / 403 / 429 / network / fallback", () => {
  const E = (status, message) => ({ response: { status, data: { message } } });
  assert.equal(profileImageErrorMessage(E(400, "Only JPEG, PNG, WebP, AVIF or GIF images are allowed")), "Only JPEG, PNG, WebP, AVIF or GIF images are allowed");
  assert.equal(profileImageErrorMessage(E(400, ["first", "second"])), "first");
  assert.match(profileImageErrorMessage(E(413)), /larger than 5 MB/);
  assert.match(profileImageErrorMessage(E(401)), /session has expired/);
  assert.match(profileImageErrorMessage(E(403)), /only change your own/);
  assert.match(profileImageErrorMessage(E(429)), /Too many attempts/);
  assert.match(profileImageErrorMessage({ code: "ERR_NETWORK", message: "Network Error" }), /Network error/);
  assert.match(profileImageErrorMessage(new Error("x")), /Failed to upload your profile image/);
});

// ---------------------------------------------------------------- component behaviour (source-level)
const comp = code(read("src/components/Account/ProfileImageUploader.tsx"));
test("[SOURCE-LEVEL] selection is validated BEFORE it is kept; an invalid file shows the error and is discarded", () => {
  const pick = comp.slice(comp.indexOf("const onPick"), comp.indexOf("const onSave"));
  assert.ok(pick.indexOf("validateProfileImage(picked)") < pick.indexOf("setFile(picked)"));
  assert.match(pick, /if \(problem\) \{\s*setError\(problem\);\s*reset\(\);\s*return;/);
});
test("[SOURCE-LEVEL] preview: local object URL shown first, nothing uploaded until 'Save photo', URL released", () => {
  assert.match(comp, /setPreview\(URL\.createObjectURL\(picked\)\)/);
  assert.match(comp, /const shown = preview \?\? /);
  assert.match(comp, /URL\.revokeObjectURL\(preview\)/);
  const pick = comp.slice(comp.indexOf("const onPick"), comp.indexOf("const onSave"));
  assert.ok(!/mutate\(/.test(pick));
  assert.match(comp, /onClick=\{onSave\}/);
});
test("[SOURCE-LEVEL] loading state: controls disabled and button shows 'Uploading…' while pending; double submit blocked", () => {
  assert.match(comp, /if \(!file \|\| isPending\) return;/);
  assert.match(comp, /loading=\{isPending\}/);
  assert.match(comp, /Uploading…/);
  assert.match(comp, /disabled=\{isPending\}/);
});
test("[SOURCE-LEVEL] feedback: success toast + inline message, errors inline with role=alert; polite live region", () => {
  assert.match(comp, /toast\.success\("Profile image updated!"\)/);
  assert.match(comp, /Your profile image has been updated\./);
  assert.match(comp, /onError: \(err\) => setError\(profileImageErrorMessage\(err\)\)/);
  assert.match(comp, /aria-live="polite"/);
  assert.match(comp, /role="alert"/);
});
test("[SOURCE-LEVEL] missing / broken image falls back to the initial avatar", () => {
  assert.match(comp, /\{shown \? \(/);
  assert.match(comp, /<span aria-hidden="true">\{initial\}<\/span>/);
  assert.match(comp, /onError=\{\(\) => \{ if \(!preview && image\) setBrokenSrc\(image\); \}\}/);
});
test("[SOURCE-LEVEL] accessibility + responsive: labelled input/buttons, alt text, wrapping controls, stacked on mobile", () => {
  assert.match(comp, /accept=\{PROFILE_IMAGE_ACCEPT\}/);
  assert.match(comp, /aria-label=\{shown \? "Change profile image" : "Upload profile image"\}/);
  assert.match(comp, /aria-describedby=/);
  assert.match(comp, /alt=\{preview \? "Selected profile image preview"/);
  assert.match(comp, /flex-wrap/);
  assert.match(comp, /flex-col sm:flex-row/);
  assert.match(comp, /className="sr-only"/);
});

// ---------------------------------------------------------------- scope / own-profile only
test("[SOURCE-LEVEL] own profile only: no user id prop/param anywhere in the uploader, service or hook", () => {
  assert.ok(!/userId|customerId|\bid\b\s*[:,}]/.test(comp.replace(/inputId/g, "")));
  assert.ok(!/uploadProfileImage:\s*\([^)]*id/i.test(code(read("src/services/accountService.ts"))));
  assert.ok(!/useUploadProfileImage = \(\s*\w/.test(code(read("src/hooks/useAccountAuth.ts"))));
});
test("[SOURCE-LEVEL] the account profile page renders the uploader from the customer's own profile; other fields/forms unchanged", () => {
  const page = read("src/app/(pages)/account/profile/page.tsx");
  assert.match(page, /<ProfileImageUploader name=\{profile\.name\} image=\{profile\.image\}>/);
  for (const keep of ["Personal Details", "Security & Password", "BdAddressFields", "Save Profile Changes", "Update Password"]) assert.ok(page.includes(keep), keep);
});
test("[SOURCE-LEVEL] out of scope stays untouched: no header/storefront or Google-sync wiring in this change", () => {
  const files = [comp, code(read("src/lib/customerProfileImage.ts"))].join("\n");
  assert.ok(!/google/i.test(files));
  assert.ok(!/\b\w*Header\b|components\/layout|Navbar/.test(files));
});
