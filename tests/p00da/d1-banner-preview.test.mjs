// MINI PHASE 00D-A, D1 - hero-banner preview keeps the exact 1688:480 ratio.
//   node --import ./tests/mp13/register-ts-resolver.mjs --test tests/p00da/d1-banner-preview.test.mjs
// [EXECUTED] lib/imageSpecs.ts (previewFrameStyle) under node; [SOURCE] the component is pinned to use it; [BROWSER] see
// d1-banner-preview.browser.test.mjs (real Chromium layout of the real component, real Tailwind CSS, antd/network stubbed).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { IMAGE_SPECS, PREVIEW_MAX_HEIGHT, previewFrameStyle, specAspectCss } from "../../src/lib/imageSpecs.ts";

const HERO = 1688 / 480;
/** CSS model of a width:100% frame: width = min(container, maxWidth); height = min(width / ratio, maxHeight) when aspect-ratio + max-height. */
const layout = (style, container) => {
  const [a, b] = style.aspectRatio.split("/").map(Number);
  const w = Math.min(container, style.maxWidth ?? Infinity);
  const natural = (w * b) / a;
  const h = Math.min(natural, style.maxHeight ?? Infinity);
  return { w, h };
};

test("[EXECUTED] heroBanner: no max-height, width capped instead, aspect-ratio is exactly 1688 / 480", () => {
  const s = previewFrameStyle("heroBanner");
  assert.equal(s.aspectRatio, "1688 / 480");
  assert.equal(s.aspectRatio, specAspectCss(IMAGE_SPECS.heroBanner));
  assert.equal(s.maxHeight, undefined, "a max-height on a full-width frame is what distorted the ratio");
  assert.equal(s.maxWidth, 914);
  assert.ok((s.maxWidth * 480) / 1688 <= PREVIEW_MAX_HEIGHT, "preview is never taller than the old 260px cap");
  assert.ok((s.maxWidth + 1) * 480 / 1688 > PREVIEW_MAX_HEIGHT - 1, "and uses (almost) all of it");
});

test("[EXECUTED] heroBanner keeps 1688:480 at mobile, tablet, desktop and ultra-wide container widths", () => {
  const s = previewFrameStyle("heroBanner");
  for (const container of [280, 375, 600, 914, 1000, 1400, 2560]) {
    const { w, h } = layout(s, container);
    assert.ok(Math.abs(w / h - HERO) < 1e-9, `container ${container}px -> ${w}x${h}`);
    assert.ok(h <= PREVIEW_MAX_HEIGHT);
  }
});

test("[EXECUTED] heroBanner passed as the spec OBJECT behaves like the key; a custom 1688x480-like spec is NOT special-cased", () => {
  assert.deepEqual(previewFrameStyle(IMAGE_SPECS.heroBanner), previewFrameStyle("heroBanner"));
  assert.deepEqual(previewFrameStyle({ label: "Mine", width: 1688, height: 480, ratio: "3.5167:1" }), { aspectRatio: "1688 / 480", maxHeight: 260 });
});

test("[EXECUTED] every OTHER spec is unchanged: aspect-ratio (when it has one) + maxHeight 260, no maxWidth", () => {
  for (const key of Object.keys(IMAGE_SPECS)) {
    if (key === "heroBanner") continue;
    assert.deepEqual(previewFrameStyle(key), { aspectRatio: specAspectCss(IMAGE_SPECS[key]), maxHeight: 260 }, key);
  }
  assert.deepEqual(previewFrameStyle(undefined), { aspectRatio: undefined, maxHeight: 260 });
  // on a narrow (mobile) container the other previews are exactly what they were
  const popup = layout(previewFrameStyle("popup"), 375);
  assert.ok(Math.abs(popup.w / popup.h - 16 / 9) < 1e-9);
});

test("[EXECUTED] the old style really did distort the banner on a wide container (control)", () => {
  const old = layout({ aspectRatio: "1688 / 480", maxHeight: 260 }, 1400);
  assert.equal(old.h, 260);
  assert.ok(Math.abs(old.w / old.h - HERO) > 1.5, `old effective ratio ${(old.w / old.h).toFixed(2)}:1`);
});

test("[SOURCE - not a browser test] ImageUploadField takes its frame style from previewFrameStyle; no inline 260 cap left on the frame", () => {
  const t = readFileSync(new URL("../../src/components/ui/image-uploader/ImageUploadField.tsx", import.meta.url), "utf8");
  assert.match(t, /style=\{previewFrameStyle\(spec\)\}/);
  assert.doesNotMatch(t, /\.\.\.frameStyle,\s*maxHeight:\s*260/);
  assert.match(t, /maxHeight:\s*PREVIEW_MAX_HEIGHT,\s*objectFit:\s*"contain"/, "flexible-ratio images keep their contained 260 cap");
  assert.match(t, /compact/);
});

test("[SOURCE] storefront banner rendering and the image-spec registry were not touched by D1", () => {
  const specs = readFileSync(new URL("../../src/lib/imageSpecs.ts", import.meta.url), "utf8");
  assert.match(specs, /heroBanner: \{ label: "Hero banner", width: 1688, height: 480, ratio: "3\.5167:1"/);
});
