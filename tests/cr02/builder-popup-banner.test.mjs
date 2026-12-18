// Run with: node --test tests/cr02/builder-popup-banner.test.mjs
// Client Review Mini Phase 02: no storefront popup inside the Homepage Builder, a popup that always closes,
// no "Shop Now" button on homepage banners, builder behaviour preserved.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  isBuilderPreviewPath, shouldShowPublicPopup, readDismissedPopupId, rememberDismissedPopup, POPUP_SESSION_KEY,
} from "../../src/lib/popupGuard.ts";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const code = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

// ---------------------------------------------------------------- popup guard
test("the builder's preview route is recognised in every spelling", () => {
  for (const p of ["/homepage-preview", "/homepage-preview/", "/homepage-preview?clean=1", "/homepage-preview/x"]) assert.equal(isBuilderPreviewPath(p), true, p);
  for (const p of ["/", "/products", "/homepage-previews", "/admin/homepage-builder", "/x/homepage-preview", "", null, undefined]) assert.equal(isBuilderPreviewPath(p), false, String(p));
});

test("popup is allowed on normal storefront pages and refused in the preview or in any iframe", () => {
  assert.equal(shouldShowPublicPopup({ pathname: "/", inFrame: false }), true);
  assert.equal(shouldShowPublicPopup({ pathname: "/products/x", inFrame: false }), true);
  assert.equal(shouldShowPublicPopup({ pathname: "/homepage-preview", inFrame: false }), false);
  assert.equal(shouldShowPublicPopup({ pathname: "/homepage-preview", inFrame: true }), false);
  assert.equal(shouldShowPublicPopup({ pathname: "/", inFrame: true }), false);
});

test("dismissal storage works, and a throwing storage never breaks closing", () => {
  const mem = new Map();
  const ok = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v) };
  assert.equal(readDismissedPopupId(ok), null);
  assert.equal(rememberDismissedPopup("p1", ok), true);
  assert.equal(mem.get(POPUP_SESSION_KEY), "p1");
  assert.equal(readDismissedPopupId(ok), "p1");
  const broken = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("quota"); } };
  assert.equal(readDismissedPopupId(broken), null);
  assert.equal(rememberDismissedPopup("p1", broken), false);
});

// ---------------------------------------------------------------- popup component wiring
test("PublicPopupModal: guarded, closes before storing, can not reopen, has several ways to close", () => {
  const src = read("src/components/common/PublicPopupModal/index.tsx");
  assert.match(src, /shouldShowPublicPopup\(\{ pathname, inFrame \}\)/);
  assert.match(src, /if \(!allowed \|\| !popup\) return null;/);
  assert.match(src, /if \(!allowed\) return;/, "no request at all in the builder preview");
  const close = src.slice(src.indexOf("const handleClose"), src.indexOf("if (!allowed || !popup)"));
  assert.ok(close.indexOf("setIsOpen(false)") < close.indexOf("rememberDismissedPopup"), "close first, then remember");
  assert.match(src, /dismissedInMemory\.has\(record\.id\)/);
  assert.match(src, /onCancel=\{handleClose\}/);
  assert.match(src, /closable\s+maskClosable\s+keyboard/);
  assert.match(src, /<button\s+type="button"\s+onClick=\{handleClose\}/, "visible Close button");
  assert.doesNotMatch(code(src), /sessionStorage\./, "storage only through the guarded helpers");
});

test("the storefront keeps its popup; the admin area (the builder) never mounts it", () => {
  assert.match(read("src/components/common/StorefrontShell.tsx"), /<PublicPopupModal \/>/);
  assert.match(read("src/app/admin/homepage-builder/page.tsx") + read("src/app/admin/homepage-builder/_components/HomepageBuilder.tsx"), /^(?![\s\S]*PublicPopupModal)/);
});

// ---------------------------------------------------------------- builder behaviour preserved
test("Homepage Builder: unsaved-change protection and its own dialogs are intact", () => {
  const b = read("src/app/admin/homepage-builder/_components/HomepageBuilder.tsx");
  assert.match(b, /const dirty = boot\.state === "ready" && snap\(sections\) !== savedSnap;/);
  assert.match(b, /window\.addEventListener\("beforeunload", h\)/);
  assert.match(b, /if \(!dirty\) return;/);
  assert.match(b, /const \[addOpen, setAddOpen\] = useState\(false\);/, "Add-section dialog starts closed");
  assert.match(b, /onCancel=\{\(\) => setAddOpen\(false\)\}/);
  assert.equal((b.match(/Modal\.confirm\(/g) ?? []).length, 3, "conflict, remove and publish confirmations are unchanged");
  assert.match(b, /title: "Draft changed elsewhere"/);
});

// ---------------------------------------------------------------- banners
test("hero banners: no Shop Now button and no leftover button code", () => {
  const src = read("src/components/Home/HeorSlider/index.tsx");
  assert.doesNotMatch(src, /Shop Now|SlideCta|slide\.cta|HomeIcon/);
  assert.doesNotMatch(read("src/components/Home/homeData.ts"), /cta: "Shop Now"/);
});

test("hero banners: whole slide stays clickable, caption is rebalanced, gradient only with a caption", () => {
  const src = read("src/components/Home/HeorSlider/index.tsx");
  assert.match(src, /<Link\s+href=\{slide\.link\}\s+aria-label=/);
  assert.match(src, /\{hasCaption && \(\s*<>[\s\S]*bg-gradient-to-t[\s\S]*max-w-2xl/);
  assert.doesNotMatch(src, /justify-between/, "caption is no longer split against a button");
  // Mini Phase 00A: the hero Swiper is the 1688x480 box on desktop (md+) with a 2:1 crop below md;
  // no fixed/min/max height may fight that ratio at any breakpoint.
  const swiperClass = /<Swiper[\s\S]*?className="([^"]+)"/.exec(src)?.[1] ?? "";
  assert.match(swiperClass, /(^|\s)md:aspect-\[1688\/480\](\s|$)/, "hero Swiper is the 1688x480 box on desktop");
  assert.doesNotMatch(swiperClass, /aspect-video/, "hero Swiper is no longer 16:9");
  assert.doesNotMatch(swiperClass, /(^|\s)(?:[a-z0-9-]+:)*(h-\[[^\]]+\]|h-\d+|min-h-[^\s]+|max-h-[^\s]+|aspect-auto)(?=\s|$)/, "no competing height on the 16:9 box");
  assert.doesNotMatch(src, /(?:^|[\s"'`])(?:(?:sm|md|lg|xl):)?h-\[(?:220|320|400|480)px\]/, "obsolete fixed hero heights are gone");
  // the slide fills the box, and every breakpoint still has a caption size
  assert.match(src, /relative h-full w-full/);
  assert.match(src, /<SwiperSlide[^>]*className="h-full"/);
  for (const bp of ["text-[16px]", "sm:text-[20px]", "md:text-[24px]"]) assert.ok(src.includes(bp), bp);
});

test("section banners: the optional admin-typed label feature stays, but nothing suggests 'Shop now'", () => {
  assert.match(read("src/components/Home/HomeCollection.tsx"), /\{href && label \? \(/);
  const reg = read("src/components/Home/layout/registry.ts");
  assert.doesNotMatch(reg, /placeholder: "Shop now"/);
  assert.match(reg, /Leave empty for no button/);
});
