// P3 unit tests for src/lib/productMedia.ts (pure logic: video-first ordering).
// Run from the frontend root:  node --experimental-strip-types tests/p3/productMedia.test.mjs
// The source uses bundler-style extensionless imports, which Node's ESM loader
// can't resolve, so the two pure modules are copied to a temp dir with the one
// import path patched. Project source is not modified. (.mjs on purpose: tsconfig
// includes **/*.mts, and these imports would fail `tsc`.)
import assert from "node:assert/strict";
import { mkdtempSync, copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const lib = resolve(process.cwd(), "src/lib");
const tmp = mkdtempSync(join(tmpdir(), "p3-media-"));
copyFileSync(join(lib, "productVideo.ts"), join(tmp, "productVideo.ts"));
writeFileSync(
  join(tmp, "productMedia.ts"),
  readFileSync(join(lib, "productMedia.ts"), "utf8").replace('"./productVideo"', '"./productVideo.ts"'),
);
const { buildGalleryItems, isUsableImage } = await import(pathToFileURL(join(tmp, "productMedia.ts")).href);

const A = "https://cdn.x/a.jpg", B = "https://cdn.x/b.jpg";
const types = (v) => v.map((i) => i.type + (i.type === "video" ? ":" + i.video.kind : ""));
let n = 0;
const t = (name, fn) => { fn(); n++; console.log("PASS", name); };

t("video + multiple images -> video first", () =>
  assert.deepEqual(types(buildGalleryItems([A, B], "https://youtu.be/dQw4w9WgXcQ")), ["video:youtube", "image", "image"]));
t("direct mp4 first", () =>
  assert.deepEqual(types(buildGalleryItems([A], "https://x.com/v.mp4")), ["video:file", "image"]));
t("Cloudinary /video/upload/ is a file", () =>
  assert.equal(buildGalleryItems([], "https://res.cloudinary.com/d/video/upload/v1/x")[0].video.kind, "file"));
t("unsupported host (vimeo) still first, as link kind", () =>
  assert.deepEqual(types(buildGalleryItems([A], "https://vimeo.com/123")), ["video:link", "image"]));
t("images only when no video", () => assert.deepEqual(types(buildGalleryItems([A, B], null)), ["image", "image"]));
t("invalid / non-http videoUrl ignored", () => {
  for (const u of ["", "  ", "not a url", "javascript:alert(1)", "ftp://x/v.mp4", undefined])
    assert.deepEqual(types(buildGalleryItems([A], u)), ["image"]);
});
t("no usable media -> empty (fallback state)", () =>
  assert.deepEqual(buildGalleryItems([null, "", undefined, "garbage", "//evil.com/x.png"], undefined), []));
t("video only", () => assert.deepEqual(types(buildGalleryItems([], "https://x.com/v.webm")), ["video:file"]));
t("single image", () => assert.equal(buildGalleryItems([A]).length, 1));
t("duplicates removed (thumbnail also in gallery)", () => assert.equal(buildGalleryItems([A, A, B, A]).length, 2));
t("root-relative ok, protocol-relative rejected", () => {
  assert.ok(isUsableImage("/images/a.png")); assert.ok(!isUsableImage("//h/a.png"));
});
t("non-YouTube host with v= param is NOT embedded", () =>
  assert.equal(buildGalleryItems([], "https://evil.com/watch?v=dQw4w9WgXcQ")[0].video.kind, "link"));
console.log(`\n${n} tests passed`);
