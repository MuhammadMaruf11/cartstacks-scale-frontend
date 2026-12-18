// MINI PHASE 00D-A, D1 - REAL-BROWSER layout test (headless Chromium via Playwright).
//   node --test tests/p00da/d1-banner-preview.browser.test.mjs
// REAL: ImageUploadField + imageSpecs bundled from project source, Tailwind CSS compiled from the real class names/theme.
// STAND-INS: antd Button/Input/Progress, icons, toasts, mediaService. NOT COVERED: real antd styling, the BannerForm page, the storefront.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { have, build, resolveTool } from "./browser/build.mjs";

const skip = have() ? false : "esbuild / react / tailwindcss / playwright not installed";
const HERO = 1688 / 480;
let browser, built;
before(async () => {
  if (skip) return;
  const pw = await import(pathToFileURL(resolveTool("playwright")).href);
  const { chromium } = pw.chromium ? pw : pw.default;
  built = await build();
  browser = await chromium.launch();
});
after(async () => browser?.close());

async function frames(width) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${built.css}\nbody{margin:0}</style></head><body><div id="root"></div></body></html>`);
  await page.addScriptTag({ content: built.js });
  await page.waitForSelector("#hero img");
  const out = {};
  for (const id of ["hero", "popup", "product", "chart", "logo", "control"]) {
    out[id] = await page.locator(`#${id} img`).first().evaluate((img) => { const r = img.parentElement.getBoundingClientRect(); return { w: r.width, h: r.height }; });
  }
  await page.close();
  assert.deepEqual(errors, []);
  return out;
}

for (const width of [375, 768, 1024, 1440, 1920]) {
  test(`[BROWSER] ${width}px viewport: hero banner frame is exactly 1688:480 and never taller than 260px`, { skip }, async () => {
    const f = (await frames(width)).hero;
    assert.ok(Math.abs(f.w / f.h - HERO) < 0.02, `hero frame ${f.w}x${f.h} = ${(f.w / f.h).toFixed(4)}:1`);
    assert.ok(f.h <= 260.01, `height ${f.h}`);
    if (width >= 1024) assert.ok(f.w >= 913 && f.w <= 915, `wide containers use the 914px maximum, got ${f.w}`);
  });
}

test("[BROWSER] control: the pre-fix style (aspect-ratio + max-height 260) distorts the banner on a 1440px viewport", { skip }, async () => {
  const c = (await frames(1440)).control;
  assert.ok(Math.abs(c.h - 260) < 0.5);
  assert.ok(Math.abs(c.w / c.h - HERO) > 1.5, `pre-fix ratio ${(c.w / c.h).toFixed(2)}:1`);
});

test("[BROWSER] other specs are unchanged: 260px cap on wide containers, exact ratio on a narrow (mobile) one", { skip }, async () => {
  const wide = await frames(1440);
  for (const id of ["popup", "product", "logo"]) assert.ok(Math.abs(wide[id].h - 260) < 0.5, `${id} wide height ${wide[id].h}`);
  assert.ok(Math.abs(wide.popup.w - 1438) < 1, `other specs stay full-width (1440 viewport minus the card's 2px border), got ${wide.popup.w}`);
  const narrow = await frames(375);
  assert.ok(Math.abs(narrow.popup.w / narrow.popup.h - 16 / 9) < 0.02, "popup 16:9 on mobile");
  assert.ok(Math.abs(narrow.product.w / narrow.product.h - 1) < 0.02 || narrow.product.h <= 260.01, "product 1:1 on mobile");
  assert.ok(narrow.chart.h <= 260.01, "flexible-ratio images keep the 260px cap");
});
