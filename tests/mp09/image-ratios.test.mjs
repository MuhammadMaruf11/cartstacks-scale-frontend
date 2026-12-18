// Mini Phase 09 - image-ratio contract, SOURCE-LEVEL. Run: node --test tests/mp09/image-ratios.test.mjs
// [SOURCE-LEVEL] reads component source and checks which wrapper class carries the ratio, by image purpose.
// It proves the classes are in place; the actual rendered ratios are measured in Chromium by tests/mp09/mp09.browser.test.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
// every className="..." / className={`...`} string in a file
const classStrings = (text) => [...text.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)].map((m) => m[1] ?? m[2]);
const withToken = (p, token) => classStrings(src(p)).filter((c) => c.split(/\s+/).includes(token));
const RATIO_TOKEN = /(^|\s)(?:[a-z0-9-]+:)*(aspect-[^\s]+|h-\[[^\]]+\]|h-\d+|min-h-[^\s]+)(?=\s|$)/;

const PRODUCT_CARDS = [
  "src/components/common/ProductsCard/index.tsx", // listing/grids/wishlist/homepage sections
  "src/components/Home/ProductTile.tsx", // homepage rails (all four variants)
];
const SKELETONS = ["src/app/(pages)/products/loading.tsx", "src/app/(pages)/categories/loading.tsx", "src/app/(pages)/categories/[slug]/loading.tsx"];
const BANNERS = [
  ["homepage campaign banner", "src/components/Home/CampaignBanner/index.tsx"],
  ["homepage collection/clearance banner", "src/components/Home/HomeCollection.tsx"],
  ["campaign page banner", "src/app/(pages)/campaign/page.tsx"],
  ["category page header banner", "src/app/(pages)/categories/[slug]/page.tsx"],
  ["shop page banner", "src/app/(pages)/shops/[slug]/page.tsx"],
  ["shop card cover", "src/components/shop/ShopCard.tsx"],
  ["homepage shop showcase cover", "src/components/Home/HomeShopShowcase.tsx"],
  ["homepage community card cover", "src/components/Home/HomeCommunity.tsx"],
  ["popup promotional image", "src/components/common/PublicPopupModal/index.tsx"],
  ["about hero image", "src/app/(pages)/about/_components/HeroBannerSection.tsx"],
];

test("[SOURCE-LEVEL] product-card image boxes are 1:1 (aspect-square), object-cover, no leftover 3:4 / 4:3", () => {
  const card = src(PRODUCT_CARDS[0]);
  const box = withToken(PRODUCT_CARDS[0], "aspect-square");
  assert.equal(box.length, 1, "ProductsCard has exactly one aspect-square image wrapper");
  assert.ok(box[0].includes("overflow-hidden") && box[0].includes("relative"), "wrapper clips + positions the fill image");
  assert.match(card, /fill[\s\S]{0,200}object-cover/, "image fills the box with object-cover");
  for (const f of PRODUCT_CARDS) assert.doesNotMatch(src(f), /aspect-(3\/4|\[4\/3\]|4\/3|\[3\/4\])/, `${f}: no non-square card ratio left`);
  // ProductTile: every variant uses the square aspect
  const tile = src(PRODUCT_CARDS[1]);
  const variants = [...tile.matchAll(/(rail|flash|wide|grid): \{[^}]*aspect: "([^"]+)"/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(variants, [["rail", "aspect-square"], ["flash", "aspect-square"], ["wide", "aspect-square"], ["grid", "aspect-square"]]);
  assert.match(tile, /className="object-cover"/);
  // no responsive override can break it
  for (const c of [...classStrings(card), ...classStrings(tile)]) if (c.includes("aspect-square")) assert.doesNotMatch(c, /(sm|md|lg|xl|2xl):aspect-/, "no breakpoint-specific aspect on card images");
});

test("[SOURCE-LEVEL] loading skeletons reserve the same 1:1 box as the real card (no shift when cards arrive)", () => {
  for (const f of SKELETONS) {
    assert.match(src(f), /aspect-square/, `${f} uses aspect-square`);
    assert.doesNotMatch(src(f), /aspect-3\/4/, `${f} no longer reserves 3:4`);
  }
});

test("[SOURCE-LEVEL] banners / covers: one 16:9 wrapper (aspect-video), no competing height or responsive ratio on it", () => {
  for (const [name, f] of BANNERS) {
    const wrappers = withToken(f, "aspect-video");
    assert.ok(wrappers.length >= 1, `${name}: has an aspect-video wrapper (${f})`);
    for (const w of wrappers) {
      assert.doesNotMatch(w, /(^|\s)(?:[a-z0-9-]+:)+aspect-/, `${name}: no breakpoint-specific aspect override`);
      assert.doesNotMatch(w, /(^|\s)(?:[a-z0-9-]+:)*(h-\[[^\]]+\]|h-\d+|h-(full|auto)|min-h-[^\s]+|max-h-[^\s]+|aspect-auto)(?=\s|$)/, `${name}: no fixed/min/max height fighting the ratio -> "${w}"`);
    }
  }
  assert.doesNotMatch(src("src/components/Home/CampaignBanner/index.tsx"), /aspect-16\/[67]|lg:h-\[480px\]/);
  assert.doesNotMatch(src("src/components/Home/HeorSlider/index.tsx"), /sm:h-\[320px\]|md:h-\[400px\]|lg:h-\[480px\]/);
});

test("[SOURCE-LEVEL] banner images still crop with object-cover and keep their existing object-position", () => {
  assert.match(src("src/components/Home/HeorSlider/index.tsx"), /object-cover object-center/);
  assert.match(src("src/components/Home/CampaignBanner/index.tsx"), /object-cover object-center/);
  assert.match(src("src/app/(pages)/about/_components/HeroBannerSection.tsx"), /fill[\s\S]{0,250}object-cover/);
  // There is NO focal-point field anywhere in the storefront code today, so nothing could be dropped.
  const focal = ["src/components/Home/HeorSlider/index.tsx", "src/components/Home/CampaignBanner/index.tsx", "src/lib/productMedia.ts"].some((f) => /focal|objectPosition|object-position/i.test(src(f)));
  assert.equal(focal, false);
});

test("[SOURCE-LEVEL] unrelated image types were NOT given a ratio rule", () => {
  // Product details gallery
  const gallery = src("src/app/(pages)/products/[slug]/_components/ProductLeft.tsx");
  assert.doesNotMatch(gallery, /aspect-video/);
  // logos / avatars / thumbnails keep their own sizing
  assert.match(src("src/components/shop/BrandCard.tsx"), /max-h-16 w-auto object-contain/);
  assert.match(src("src/components/shop/ShopCard.tsx"), /h-16 w-16 overflow-hidden rounded-xl/, "shop logo box unchanged");
  assert.match(src("src/app/(pages)/shops/[slug]/page.tsx"), /h-24 w-24 shrink-0 overflow-hidden rounded-xl/, "shop page logo box unchanged");
  assert.match(src("src/components/Home/CategorySection/index.tsx"), /h-14 w-14[^"]*rounded-2xl/, "category icon tile unchanged");
  assert.match(src("src/components/ui/CartDrawer.tsx"), /<Image|<img/);
  assert.match(src("src/components/common/Header/SearchBox.tsx"), /w-8 h-8 object-cover rounded/, "search thumbnail unchanged");
  assert.match(src("src/components/ui/QuickViewModal.tsx"), /className="object-cover"/);
  assert.doesNotMatch(src("src/components/common/Header/index.tsx"), /aspect-video|aspect-square/);
  assert.match(src("src/components/Home/HomeShopShowcase.tsx"), /aspect-square rounded-lg overflow-hidden/, "showcase product thumbs were already 1:1");
});

test("[SOURCE-LEVEL] the ratio is applied per purpose, not by a global rule", () => {
  for (const css of [src("src/app/globals.css"), src("src/app/custom.css")]) {
    assert.doesNotMatch(css, /(^|\n)\s*(img|\.next-image|\[data-nimg\])[^{]*\{[^}]*aspect-ratio/, "no global img aspect-ratio rule");
  }
});

test("[SOURCE-LEVEL] Mini Phase 00A: homepage hero is 1688x480 on desktop with a responsive crop, 16:9 not used", () => {
  const hero = src("src/components/Home/HeorSlider/index.tsx");
  const cls = /<Swiper[\s\S]*?className="([^"]+)"/.exec(hero)?.[1] ?? "";
  assert.match(cls, /md:aspect-\[1688\/480\]/);
  assert.match(cls, /(^|\s)aspect-\[2\/1\](\s|$)/, "mobile uses a taller 2:1 crop, not the desktop ratio");
  assert.doesNotMatch(cls, /aspect-video|16\/9/);
  assert.match(hero, /fill[\s\S]{0,250}object-cover object-center/, "image fills the frame with object-cover (no stretching)");
});
