// MINI PHASE 13 - global image uploader.
//   node --import ./tests/mp13/register-ts-resolver.mjs --test tests/mp13/image-uploader.test.mjs
// [EXECUTED] lib/imageSpecs.ts runs under node. [SOURCE-LEVEL] wiring is pinned by reading source (no browser/node_modules here).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { IMAGE_SPECS, resolveImageSpec, formatSpecSize, specAspectCss, specSummary } from "../../src/lib/imageSpecs.ts";

const read = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

test("[EXECUTED] every spec has a ratio and consistent size/ratio", () => {
  for (const [k, s] of Object.entries(IMAGE_SPECS)) {
    assert.ok(s.label && s.ratio, k);
    if (s.width && s.height) {
      const [a, b] = s.ratio.includes(":") ? s.ratio.split(":").map(Number) : [0, 0];
      assert.ok(Math.abs(s.width / s.height - a / b) < 0.02, `${k} ${s.width}x${s.height} vs ${s.ratio}`);
    }
  }
});
test("[EXECUTED] purpose-based values + helpers", () => {
  assert.equal(IMAGE_SPECS.productImage.ratio, "1:1");
  assert.equal(IMAGE_SPECS.heroBanner.ratio, "3.5167:1");
  assert.equal(IMAGE_SPECS.seoImage.ratio, "1.91:1");
  assert.equal(formatSpecSize(IMAGE_SPECS.heroBanner), "1688 × 480 px");
  assert.equal(specAspectCss(IMAGE_SPECS.heroBanner), "1688 / 480");
  assert.equal(formatSpecSize(IMAGE_SPECS.sizeChart), "1200 px wide");
  assert.equal(specAspectCss(IMAGE_SPECS.favicon), "512 / 512");
  assert.equal(specAspectCss(IMAGE_SPECS.sizeChart), undefined);
  assert.equal(resolveImageSpec(undefined), IMAGE_SPECS.generic);
  assert.match(specSummary(IMAGE_SPECS.popup, "max 5 MB"), /1280 × 900|1280 × 720 px · 16:9 ratio · max 5 MB/);
});

const FIELD_FILES = [
  "app/admin/homepage-builder/_components/SectionEditor.tsx",
  "app/admin/settings/(site-settings)/basic-information/_components/BasicInformationForm.tsx",
  "app/admin/settings/(site-settings)/seo-setup/_components/SeoSetupForm.tsx",
  "app/admin/settings/(page-settings)/campaign/_components/CampaignForm.tsx",
  "app/admin/settings/(page-settings)/popup-modal/_components/PopupModalForm.tsx",
  "app/admin/settings/(page-settings)/about-setup/_components/SectionModal.tsx",
  "app/admin/settings/(page-settings)/banner/_components/BannerForm.tsx",
  "app/admin/products/_components/ProductsComp/ProductModals.tsx",
  "app/admin/products/_components/ProductsComp/variations/VariationForm.tsx",
  "app/admin/products/_components/SizeChartsComp/SizeChartsForm.tsx",
  "app/admin/products/_components/CategoriesComp/CategoryForm.tsx",
  "app/admin/products/_components/AttributeComp/ImageUrlField.tsx",
];
test("[SOURCE] image fields use shared uploaders, no private Upload.Dragger copies", () => {
  for (const f of FIELD_FILES) {
    const t = read(f);
    if (f.endsWith("ImageUrlField.tsx")) { assert.match(t, /ImageUploadField/); continue; }
    assert.match(t, /ImageUploadField|ImageFileField/, f);
    assert.doesNotMatch(t, /Upload\.Dragger/, f);
    assert.doesNotMatch(t, /mediaService\.upload/, f);
  }
});
test("[SOURCE] every shared-field usage passes a purpose spec", () => {
  const all = [...FIELD_FILES, "app/admin/products/_components/ProductsComp/tabs/FilesMediaTab.tsx", "app/admin/products/_components/ProductsComp/tabs/SeoSetupTab.tsx",
    "app/admin/products/_components/ShopComp/ShopForm.tsx", "app/admin/products/_components/BrandComp/BrandForm.tsx", "app/admin/products/_components/EntityFields/SeoFields.tsx",
    "app/admin/products/_components/AttributeComp/OptionsEditor.tsx"];
  for (const f of all) {
    const t = read(f);
    for (const m of t.matchAll(/<(ImageUploadField|ImageFileField|ImageDropzone|ImageUrlField)\b[\s\S]*?\/>/g)) {
      if (/\.\.\.props|\{\.\.\./.test(m[0]) || /props\.spec/.test(m[0])) continue;
      assert.match(m[0], /spec[=:]/, `${f}: ${m[0].slice(0, 60)}`);
    }
  }
});
test("[SOURCE] spec keys used exist in the registry", () => {
  const known = new Set(Object.keys(IMAGE_SPECS));
  for (const f of FIELD_FILES) for (const m of read(f).matchAll(/spec="(\w+)"/g)) assert.ok(known.has(m[1]), `${f}: ${m[1]}`);
});
test("[SOURCE] hint, validation, progress, replace/remove live in the shared components", () => {
  const up = read("components/ui/image-uploader/ImageUploadField.tsx");
  assert.match(up, /validateImageFile/); assert.match(up, /Progress/); assert.match(up, /Replace/); assert.match(up, /Remove/); assert.match(up, /ImageSpecHint/);
  assert.match(up, /mediaService\.upload\(file, folder/);
  const fl = read("components/ui/image-uploader/ImageFileField.tsx");
  assert.match(fl, /validateImageFile/); assert.match(fl, /Replace/); assert.match(fl, /ImageSpecHint/);
  assert.match(read("components/ui/image-uploader/ImageSpecHint.tsx"), /Recommended/);
  assert.match(read("services/mediaService.ts"), /onUploadProgress/);
  assert.match(read("services/mediaService.ts"), /endpoints\.media\.upload/);
});
test("[SOURCE] old conflicting hardcoded size labels are gone", () => {
  assert.doesNotMatch(read("app/admin/settings/(page-settings)/banner/_components/BannerForm.tsx"), /1688/);
  assert.doesNotMatch(read("app/admin/settings/(page-settings)/campaign/_components/CampaignForm.tsx"), /1688/);
});

test("[EXECUTED] Mini Phase 00A: hero banner is 1688x480; unrelated specs unchanged", () => {
  const h = IMAGE_SPECS.heroBanner;
  assert.deepEqual([h.width, h.height], [1688, 480]);
  assert.ok(Math.abs(h.width / h.height - 3.5167) < 0.001);
  assert.ok(!(h.width === 1600 && h.height === 900), "old 1600x900 no longer used for the hero banner");
  assert.doesNotMatch(specSummary(h, "x"), /1600|900/);
  assert.match(specSummary(h, "x"), /1688 × 480 px · 3\.5167:1 ratio/);
  const same = { productImage: [1000, 1000, "1:1"], variantImage: [1000, 1000, "1:1"], categoryImage: [512, 512, "1:1"], popup: [1280, 720, "16:9"], shopCover: [1280, 720, "16:9"], seoImage: [1200, 630, "1.91:1"], campaignBanner: [1600, 900, "16:9"], homeBanner: [1600, 900, "16:9"], shopBanner: [1600, 900, "16:9"] };
  for (const [k, [w, hh, r]] of Object.entries(same)) assert.deepEqual([IMAGE_SPECS[k].width, IMAGE_SPECS[k].height, IMAGE_SPECS[k].ratio], [w, hh, r], k);
});
test("[SOURCE-LEVEL] Mini Phase 00A: BannerForm uses heroBanner spec (preview ratio derives from it)", () => {
  assert.match(read("app/admin/settings/(page-settings)/banner/_components/BannerForm.tsx"), /spec="heroBanner"/);
  assert.match(read("components/ui/image-uploader/ImageUploadField.tsx"), /aspectRatio: specAspectCss\(s\)/);
});
