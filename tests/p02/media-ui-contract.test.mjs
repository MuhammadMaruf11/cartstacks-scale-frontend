// Run with: npx tsx --test tests/p02/media-ui-contract.test.mjs
// PHASE 02 — SOURCE-CONTRACT checks for the Media Center picker, YouTube preview and storefront video wiring.
// (No DOM is available offline, so these assert the wiring in the source, layout-independently.)
import test from "node:test";
import assert from "node:assert/strict";
import { readSrc, norm } from "../_lib/source.mjs";

const picker = norm(readSrc("src/components/ui/image-uploader/MediaPickerModal.tsx"));
const field = norm(readSrc("src/components/ui/image-uploader/ImageUploadField.tsx"));
const preview = norm(readSrc("src/app/admin/products/_components/ProductsComp/fields/VideoUrlPreview.tsx"));
const filesTab = norm(readSrc("src/app/admin/products/_components/ProductsComp/tabs/FilesMediaTab.tsx"));
const schema = norm(readSrc("src/app/admin/products/_components/ProductsComp/ProductSchema.ts"));
const svc = norm(readSrc("src/services/mediaService.ts"));
const eps = norm(readSrc("src/lib/endpoints.ts"));
const slide = norm(readSrc("src/app/(pages)/products/[slug]/_components/ProductVideoSlide.tsx"));
const left = norm(readSrc("src/app/(pages)/products/[slug]/_components/ProductLeft.tsx"));
const page = norm(readSrc("src/app/admin/media/page.tsx"));

test("picker: cursor-paged browse + search/folder/type filters through the existing Media Center API only", () => {
  assert.match(picker, /useInfiniteQuery/);
  assert.match(picker, /fetchCloudinaryAssets\(\{ q: debounced \|\| undefined, folder, format, cursor: pageParam, limit: PAGE_SIZE \}\)/);
  assert.match(picker, /getNextPageParam/);
  assert.match(picker, /fetchCloudinaryFolders/);
  assert.match(picker, /useDebounce\(search, 350\)/);
  assert.ok(!/deleteCloudinaryAsset|replaceCloudinaryAsset|registerCloudinaryAsset|uploadMedia/.test(picker), "picker must be read-only");
  assert.match(picker, /isError/);          // error state
  assert.match(picker, /Retry/);
  assert.match(picker, /No images found/);  // empty state
  assert.match(picker, /Use this image/);
  assert.match(picker, /secureUrl \|\| selected\?\.url/);
});

test("picker: responsive (stacked filters on mobile, 2-col grid, viewport-capped modal)", () => {
  assert.match(picker, /w-full sm:w-48/);
  assert.match(picker, /grid-cols-2 gap-3/);
  assert.match(picker, /width="min\(960px, 96vw\)"/);
});

test("ImageUploadField: library button is gated by media.view and does not alter the upload path", () => {
  assert.match(field, /hasPermission\("media\.view"\)/);
  assert.match(field, /allowLibrary && hasPermission\("media\.view"\)/);
  assert.match(field, /allowLibrary = true/);
  assert.match(field, /<MediaPickerModal/);
  // selecting stores the URL through onChange — no re-upload
  assert.match(field, /const pick = \(url: string\) => \{[^}]*onChange\?\.\(url\)/);
  // upload flow is untouched
  assert.match(field, /mediaService\.upload\(file, folder/);
});

test("YouTube preview: instant client validation + debounced server check; failures never block the form", () => {
  assert.match(preview, /checkVideoInput\(value\)/);
  assert.match(preview, /useDebounce\(/);
  assert.match(preview, /fetchYoutubePreview\(debounced, signal\)/);
  assert.match(preview, /retry: false/);
  for (const s of ["available", "unavailable", "embedding_disabled", "unknown"]) assert.match(preview, new RegExp(s));
  assert.match(preview, /rel="noopener noreferrer"/);
  assert.match(preview, /check\.state === "invalid"/);
  assert.match(preview, /aspect-video/);
  assert.match(filesTab, /<VideoUrlPreview value=\{watch\("videoUrl"\)\} \/>/);
});

test("form schema rejects invalid YouTube links with the shared checker", () => {
  assert.match(schema, /checkVideoInput\(v\)\.state !== "invalid"/);
  assert.match(schema, /import \{ checkVideoInput \} from "@\/lib\/productVideo"/);
});

test("service + endpoint are wired to the backend route", () => {
  assert.match(eps, /youtubePreview: "\/v1\/media\/youtube\/preview"/);
  assert.match(svc, /clientApi\.get\(endpoints\.media\.youtubePreview, \{ params: \{ url \}, signal \}\)/);
});

test("storefront: iframe only after play, built embed URL, poster falls back, thumbnails independent of IMAGE_REMOTE_HOSTS", () => {
  assert.match(slide, /if \(playing\)/);
  assert.match(slide, /src=\{video\.embedUrl\}/);
  assert.match(slide, /referrerPolicy="strict-origin-when-cross-origin"/);
  assert.match(slide, /onError=\{\(\) => setPosterBroken\(true\)\}/);
  assert.match(slide, /unoptimized/);
  assert.match(left, /src=\{it\.video\.thumbnail\}[^>]*unoptimized/);
  assert.match(slide, /absolute inset-0 h-full w-full/); // fills its aspect-ratio frame on every screen size
});

test("Media Center page: mobile-friendly filters and upload date on cards; existing flows kept", () => {
  assert.match(page, /w-full sm:max-w-md/);
  assert.match(page, /w-full sm:w-56/);
  assert.match(page, /toLocaleDateString/);
  assert.match(page, /MediaUploadModal/);
  assert.match(page, /MediaAssetDrawer/);
  assert.match(page, /canForceDelete=\{canForceDelete\}/);
});
