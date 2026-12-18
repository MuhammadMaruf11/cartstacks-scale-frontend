// Run with: node --test tests/cr04/product-gallery.test.mjs
// Client Review Mini Phase 04: every saved image (up to 11) + the saved video must be reachable in the gallery.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { edgeState, pageScrollLeft, revealScrollLeft } from "../../src/lib/thumbStrip.ts";

// productMedia.ts uses an extensionless import (bundler style): copy both pure modules to a temp dir, as tests/p3 does.
const lib = resolve(process.cwd(), "src/lib");
const tmp = mkdtempSync(join(tmpdir(), "cr04-media-"));
copyFileSync(join(lib, "productVideo.ts"), join(tmp, "productVideo.ts"));
writeFileSync(join(tmp, "productMedia.ts"), readFileSync(join(lib, "productMedia.ts"), "utf8").replace('"./productVideo"', '"./productVideo.ts"'));
const { buildGalleryItems } = await import(pathToFileURL(join(tmp, "productMedia.ts")).href);

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const imgs = (n) => Array.from({ length: n }, (_, i) => `https://cdn.example.com/p/img-${i + 1}.jpg`);
const VIDEOS = {
  none: { url: null, kind: null },
  youtube: { url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", kind: "youtube" },
  file: { url: "https://cdn.example.com/v/demo.mp4", kind: "file" },
  link: { url: "https://vimeo.com/123456", kind: "link" },
};

// ------------------------------------------------------------------ nothing is dropped, order is kept
for (const n of [1, 7, 8, 11]) {
  for (const [name, v] of Object.entries(VIDEOS)) {
    test(`gallery: ${n} image(s), video=${name}: all ${n + (v.url ? 1 : 0)} items present, video first, images in order`, () => {
      const list = imgs(n);
      const items = buildGalleryItems(list, v.url);
      assert.equal(items.length, n + (v.url ? 1 : 0), "no item may be dropped or capped");
      if (v.url) {
        assert.equal(items[0].type, "video");
        assert.equal(items[0].video.kind, v.kind);
      }
      const shown = items.filter((i) => i.type === "image").map((i) => i.src);
      assert.deepEqual(shown, list, "every image, in the saved order");
      assert.equal(new Set(items.map((i) => i.key)).size, items.length, "keys unique (stable React keys)");
    });
  }
}

test("gallery: the storage maximum (thumbnail + 10 gallery = 11 images, plus 1 video) gives 12 items", () => {
  const thumbnail = "https://cdn.example.com/p/thumb.jpg";
  const gallery = imgs(10);
  const base = [thumbnail, ...gallery].filter(Boolean); // exactly how ProductDetails builds it
  assert.equal(base.length, 11);
  const items = buildGalleryItems(base, VIDEOS.youtube.url);
  assert.equal(items.length, 12);
  assert.deepEqual(items.slice(1).map((i) => i.src), base);
});

test("gallery: a variant image that is not in the product gallery is added in front, nothing else is lost", () => {
  const base = ["https://cdn.example.com/p/thumb.jpg", ...imgs(10)];
  const variant = "https://cdn.example.com/p/variant-red.jpg";
  const items = buildGalleryItems([variant, ...base], VIDEOS.file.url);
  assert.equal(items.length, 13);
  assert.equal(items[1].src, variant);
});

test("gallery: only genuine duplicates and unusable entries are skipped", () => {
  const a = "https://cdn.example.com/a.jpg";
  const items = buildGalleryItems([a, a, "", null, "javascript:x", "/local/b.jpg"], null);
  assert.deepEqual(items.map((i) => i.src), [a, "/local/b.jpg"]);
});

// ------------------------------------------------------------------ carousel: every thumbnail is reachable
const THUMB = 64 + 8; // sm: 80px + 8px gap on larger screens
const viewports = { phone: 300, tablet: 520, desktop: 620 };
for (const [vp, width] of Object.entries(viewports)) {
  for (const count of [2, 8, 12]) {
    test(`carousel (${vp} ${width}px, ${count} thumbnails): arrows reach every thumbnail, then stop`, () => {
      const itemWidth = vp === "phone" ? 64 : 80;
      const scrollWidth = count * (itemWidth + 8);
      let scrollLeft = 0;
      const seen = new Set();
      const mark = () => {
        for (let i = 0; i < count; i++) {
          const left = i * (itemWidth + 8);
          if (left + itemWidth > scrollLeft && left < scrollLeft + width) seen.add(i);
        }
      };
      mark();
      let guard = 0;
      while (edgeState({ scrollLeft, clientWidth: width, scrollWidth }).next && guard++ < 50) {
        const nl = pageScrollLeft(1, { scrollLeft, clientWidth: width, scrollWidth });
        assert.ok(nl > scrollLeft, "each click must make progress");
        scrollLeft = nl;
        mark();
      }
      assert.ok(guard < 50, "terminates");
      assert.equal(seen.size, count, "every thumbnail was visible at some point");
      assert.equal(edgeState({ scrollLeft, clientWidth: width, scrollWidth }).next, false);
      // and back again
      guard = 0;
      while (edgeState({ scrollLeft, clientWidth: width, scrollWidth }).prev && guard++ < 50) {
        scrollLeft = pageScrollLeft(-1, { scrollLeft, clientWidth: width, scrollWidth });
      }
      assert.equal(scrollLeft, 0);
    });
  }
}

test("carousel: when everything fits there are no arrows", () => {
  assert.deepEqual(edgeState({ scrollLeft: 0, clientWidth: 600, scrollWidth: 600 }), { prev: false, next: false });
  assert.deepEqual(edgeState({ scrollLeft: 0, clientWidth: 600, scrollWidth: 603 }), { prev: false, next: false }, "rounding tolerance");
  assert.deepEqual(edgeState({ scrollLeft: 0, clientWidth: 300, scrollWidth: 960 }), { prev: false, next: true });
  assert.deepEqual(edgeState({ scrollLeft: 100, clientWidth: 300, scrollWidth: 960 }), { prev: true, next: true });
  assert.deepEqual(edgeState({ scrollLeft: 660, clientWidth: 300, scrollWidth: 960 }), { prev: true, next: false });
});

test("carousel: arrow targets are clamped to the content", () => {
  const m = { scrollLeft: 0, clientWidth: 300, scrollWidth: 960 };
  assert.equal(pageScrollLeft(-1, m), 0);
  assert.equal(pageScrollLeft(1, m), 240);
  assert.equal(pageScrollLeft(1, { ...m, scrollLeft: 600 }), 660);
});

test("carousel: selecting any item (thumbnail, main arrows, keyboard, variant) scrolls it into view", () => {
  const count = 12, w = 80, gap = 8, view = 620, scrollWidth = count * (w + gap);
  for (let i = 0; i < count; i++) {
    for (const start of [0, 200, scrollWidth - view]) {
      const item = { offsetLeft: i * (w + gap), offsetWidth: w };
      const target = revealScrollLeft(item, { scrollLeft: start, clientWidth: view, scrollWidth });
      const at = target ?? start;
      assert.ok(item.offsetLeft >= at && item.offsetLeft + w <= at + view, `item ${i} fully visible after reveal (start ${start})`);
    }
  }
  const item = { offsetLeft: 3 * 88, offsetWidth: 80 };
  assert.equal(revealScrollLeft(item, { scrollLeft: 0, clientWidth: 620, scrollWidth: 1056 }), null, "already comfortably visible: no scroll");
});

// ------------------------------------------------------------------ component wiring
test("ProductLeft: renders every item, with no cap, and the strip is never a dead-end", () => {
  const src = read("src/app/(pages)/products/[slug]/_components/ProductLeft.tsx");
  assert.doesNotMatch(src.replace(/\/\/.*$/gm, ""), /\.slice\(|MAX_THUMB|items\.length > ([2-9]|\d{2,})|Math\.min\(\s*items\.length,\s*\d/, "no fixed thumbnail limit");
  assert.match(src, /\{items\.map\(\(it, i\) => \{/, "thumbnails come straight from ALL items");
  assert.match(src, /aria-label="Show previous thumbnails"/);
  assert.match(src, /aria-label="Show more thumbnails"/);
  assert.match(src, /\{edges\.next && \(/);
  assert.match(src, /aria-label=\{`Product media, \$\{items\.length\} items`\}/);
  // a hidden scrollbar is only acceptable together with the visible arrows
  assert.ok(!/no-scrollbar/.test(src) || /Show more thumbnails/.test(src));
  assert.match(src, /revealScrollLeft\(btn, el\)/);
  assert.match(src, /prefers-reduced-motion/);
});

test("ProductLeft: selecting a thumbnail updates the main media and resets zoom", () => {
  const src = read("src/app/(pages)/products/[slug]/_components/ProductLeft.tsx");
  assert.match(src, /onClick=\{\(\) => go\(i\)\}/);
  assert.match(src, /const go = \(i: number\) => \{[\s\S]*setActive\(next\);[\s\S]*setZoomed\(false\);/);
  assert.match(src, /const current = items\[index\];/);
});

test("ProductLeft: video playback, zoom and lightbox are preserved", () => {
  const src = read("src/app/(pages)/products/[slug]/_components/ProductLeft.tsx");
  assert.match(src, /<ProductVideoSlide\s+key=\{current\.key\}/);
  assert.match(src, /This product video opens on its own site\./);
  assert.match(src, /Click to zoom in on image/);
  assert.match(src, /aria-label="Enlarge image modal"/);
  assert.match(src, /<Lightbox\s+items=\{imageItems\}/);
  assert.match(src, /onIndex=\{\(i\) =>\s+setActive\(items\.findIndex\(\(x\) => x\.key === imageItems\[i\]\.key\)\)/);
  assert.match(src, /aria-label="Previous media"/);
  assert.match(src, /aria-label="Next media"/);
  assert.match(read("src/app/(pages)/products/[slug]/_components/ProductVideoSlide.tsx"), /<video\s+src=\{video\.url\}\s+controls/);
});

test("ProductDetails passes thumbnail + the whole gallery + the video, uncapped", () => {
  const idx = read("src/app/(pages)/products/[slug]/_components/index.tsx");
  assert.match(idx, /const baseImages = \[product\?\.thumbnail, \.\.\.\(product\?\.gallery \?\? \[\]\)\]\.filter\(\s*Boolean,?\s*\)/);
  assert.doesNotMatch(idx, /\.slice\(/);
  assert.match(idx, /videoUrl=\{product\?\.videoUrl\}/);
});
