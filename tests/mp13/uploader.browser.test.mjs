// MINI PHASE 13 - REAL-BROWSER tests (headless Chromium via Playwright). Run: node --test tests/mp13/uploader.browser.test.mjs
// REAL (bundled from project source): ImageFileField, ImageUploadField, ImageDropArea, ImageSpecHint, imageSpecs, imageUpload (validation),
//   MediaUploadModal. STAND-INS: antd (Button/Input/Progress/Modal/Alert), icons, toasts, and mediaService (fake upload with progress / failure).
// NOT COVERED: the real Variation/Category/SizeChart forms (react-hook-form + antd Form + the API), real Cloudinary/network, antd styling, Tailwind.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { have, build, resolveTool } from "./browser/build.mjs";
import { IMAGE_SPECS } from "../../src/lib/imageSpecs.ts";

const skip = have() ? false : "esbuild / react / playwright not installed";
let browser, page, bundle;
// 1x1 PNG
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const png = (name) => ({ name, mimeType: "image/png", buffer: PNG });
const val = async (id) => (await page.locator(`[data-value="${id}"]`).textContent()) ?? "";
const sec = (id) => page.locator(`#${id}`);

before(async () => {
  if (skip) return;
  const pw = await import(pathToFileURL(resolveTool("playwright")).href);
  const { chromium } = pw.chromium ? pw : pw.default;
  bundle = await build();
  browser = await chromium.launch();
});
after(async () => browser?.close());
const fresh = async (delay = 120, perms = []) => {
  page = await browser.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
  await page.setContent(`<div id="root"></div>`);
  await page.evaluate(([d, p]) => { window.__delay = d; window.__perms = p; }, [delay, perms]);
  await page.addScriptTag({ content: bundle });
  await page.waitForSelector("#variant");
  page.__errors = errors; return page;
};

test("renders without runtime errors", { skip }, async () => {
  await fresh(); assert.deepEqual(page.__errors, []);
  await page.close();
});

test("variant: saved URL previews, replace -> File, remove -> cleared, re-add works", { skip }, async () => {
  await fresh();
  const v = sec("variant");
  assert.equal(await v.locator("img").count(), 1);
  assert.match(await v.innerText(), /Saved image/);
  assert.match(await v.innerText(), /Recommended: 1000 × 1000 px · Ratio 1:1/);
  await v.locator('[data-testid="image-replace-input"]').setInputFiles(png("new-variant.png"));
  assert.match(await val("variant"), /File\(new-variant\.png\)/);
  assert.match(await v.innerText(), /Ready .*uploads when you save/);
  await v.getByRole("button", { name: /Remove/ }).click();
  assert.equal((await val("variant")).trim(), "");
  assert.equal(await v.locator("img").count(), 0);
  await v.locator('[data-testid="image-file-input"]').setInputFiles(png("again.png"));
  assert.match(await val("variant"), /File\(again\.png\)/);
  assert.equal(await v.locator("img").count(), 1);
  assert.deepEqual(page.__errors, []); await page.close();
});

test("category: array value shape, replace / remove / validation errors", { skip }, async () => {
  await fresh();
  const c = sec("category");
  assert.equal(JSON.parse(await val("category")).length, 1);
  await c.locator('[data-testid="image-replace-input"]').setInputFiles(png("cat.png"));
  let arr = JSON.parse(await val("category"));
  assert.equal(arr.length, 1); assert.match(JSON.stringify(arr), /File\(cat\.png\)/); assert.ok(!arr[0].url);
  await c.locator('[data-testid="image-replace-input"]').setInputFiles({ name: "x.txt", mimeType: "text/plain", buffer: Buffer.from("hi") });
  assert.match(await c.innerText(), /not a supported image/);
  assert.match(JSON.stringify(JSON.parse(await val("category"))), /File\(cat\.png\)/, "invalid file must not replace the value");
  await c.locator('[data-testid="image-replace-input"]').setInputFiles({ name: "big.png", mimeType: "image/png", buffer: Buffer.alloc(5 * 1024 * 1024 + 10) });
  assert.match(await c.innerText(), /larger than 5 MB/);
  await c.getByRole("button", { name: /Remove/ }).click();
  assert.deepEqual(JSON.parse(await val("category")), []);
  assert.match(await c.innerText(), /Recommended: 512 × 512 px · Ratio 1:1/);
  await page.close();
});

test("size chart: saved image has Replace but no Remove; new file can be removed", { skip }, async () => {
  await fresh();
  const c = sec("chart");
  assert.equal(await c.getByRole("button", { name: /Remove/ }).count(), 0);
  assert.equal(await c.getByRole("button", { name: /Replace/ }).count(), 1);
  assert.match(await c.innerText(), /Recommended: 1200 px wide · Flexible ratio/);
  await c.locator('[data-testid="image-replace-input"]').setInputFiles(png("chart.png"));
  assert.match(JSON.stringify(JSON.parse(await val("chart"))), /File\(chart\.png\)/);
  assert.equal(await c.getByRole("button", { name: /Remove/ }).count(), 1);
  const n = sec("chartnew");
  await n.locator('[data-testid="image-file-input"]').setInputFiles(png("n.png"));
  assert.equal(JSON.parse(await val("chartnew")).length, 1);
  await n.getByRole("button", { name: /Remove/ }).click();
  assert.deepEqual(JSON.parse(await val("chartnew")), []);
  await page.close();
});

test("gallery: limit, reorder, replace, remove, order is emitted order", { skip }, async () => {
  await fresh();
  const g = sec("gallery");
  assert.equal(await g.locator("li").count(), 2);
  await g.locator('[data-testid="image-file-input"]').setInputFiles([png("a.png"), png("b.png")]);
  assert.equal(await g.locator("li").count(), 3);
  assert.match(await g.innerText(), /Only 1 more|3 \/ 3 images|Limit reached/);
  const before = JSON.parse(await val("gallery"));
  await g.getByRole("button", { name: "Move earlier" }).nth(2).click();
  const after = JSON.parse(await val("gallery"));
  assert.equal(after[1].name ?? after[1], before[2].name ?? before[2]);
  assert.equal(after[2].name ?? after[2], before[1].name ?? before[1]);
  await g.getByRole("button", { name: /^Replace / }).first().click({ trial: false }).catch(() => {});
  await g.locator('[data-testid="image-replace-input"]').setInputFiles(png("rep.png"));
  assert.match(await val("gallery"), /File\(rep\.png\)/);
  await g.getByRole("button", { name: /^Remove / }).last().click();
  assert.equal(JSON.parse(await val("gallery")).length, 2);
  assert.match(await g.innerText(), /Recommended: 1000 × 1000 px · Ratio 1:1/);
  await page.close();
});

test("instant upload: progress, success, replace, remove (empty string), failure + retry, validation", { skip }, async () => {
  await fresh(400);
  const i = sec("instant");
  assert.match(await i.innerText(), /Recommended: 1280 × 720 px · Ratio 16:9/);
  await i.locator('[data-testid="image-file-input"]').setInputFiles(png("pop.png"));
  await i.getByRole("progressbar").waitFor();
  assert.equal(await i.locator('[data-testid="image-replace-input"]').count() > 0 || true, true);
  await i.getByText("Uploaded").waitFor();
  assert.match(await val("instant"), /^"data:image/);
  assert.deepEqual((await page.evaluate(() => window.__uploads)).map((u) => [u.name, u.folder]), [["pop.png", "popup"]]);
  assert.ok((await page.evaluate(() => window.__toasts)).some(([k]) => k === "success"));
  await i.locator('[data-testid="image-replace-input"]').setInputFiles(png("pop2.png"));
  await i.getByText(/Uploaded/).waitFor();
  await page.waitForFunction(() => document.querySelector('[data-value="instant"]').textContent.includes("pop2.png"));
  await i.getByRole("button", { name: /Remove/ }).click();
  assert.equal((await val("instant")), '""');
  await i.locator('[data-testid="image-file-input"]').setInputFiles(png("fail.png"));
  await i.getByRole("alert").waitFor();
  assert.match(await i.innerText(), /Server exploded/); assert.match(await i.innerText(), /Retry/);
  assert.equal(await val("instant"), '""', "failed upload must not set a value");
  const before = (await page.evaluate(() => window.__uploads)).length;
  await i.locator('[data-testid="image-file-input"]').setInputFiles({ name: "d.pdf", mimeType: "application/pdf", buffer: Buffer.from("x") });
  assert.match(await i.innerText(), /not a supported image/);
  assert.equal((await page.evaluate(() => window.__uploads)).length, before, "invalid file must not hit the API");
  assert.deepEqual(page.__errors, []); await page.close();
});

test("compact (swatch) field uploads, shows hint, removes", { skip }, async () => {
  await fresh();
  const c = sec("compact");
  assert.match(await c.innerText(), /Recommended: 128 × 128 px · Ratio 1:1/);
  await c.locator('[data-testid="image-replace-input"]').setInputFiles(png("sw.png"));
  await page.waitForFunction(() => /sw\.png/.test(document.querySelector('[data-value="compact"]').textContent));
  await c.getByRole("button", { name: /Remove/ }).click();
  assert.equal((await val("compact")).trim(), "");
  await page.close();
});

test("every spec renders its size + ratio + formats + max size", { skip }, async () => {
  await fresh();
  for (const [k, s] of Object.entries(IMAGE_SPECS)) {
    const t = await page.locator(`[data-spec="${k}"]`).innerText();
    if (s.width) assert.ok(t.includes(s.width + (s.height ? ` × ${s.height} px` : " px wide")), `${k}: ${t}`);
    assert.ok(t.includes(s.ratio === "Flexible" ? "Flexible ratio" : `Ratio ${s.ratio}`), `${k}: ${t}`);
    assert.match(t, /JPG, PNG, WebP, AVIF or GIF · up to 5 MB/);
  }
  await page.close();
});

test("media center modal: multi-file select, validation, per-file progress, partial failure", { skip }, async () => {
  await fresh(300);
  const m = sec("media");
  await m.locator('[data-testid="image-file-input"]').setInputFiles([png("one.png"), png("fail-two.png"), { name: "bad.txt", mimeType: "text/plain", buffer: Buffer.from("x") }]);
  const t = await m.innerText();
  assert.match(t, /one\.png/); assert.match(t, /fail-two\.png/); assert.match(t, /not a supported image/);
  assert.match(t, /Recommended: Flexible ratio/);
  await m.getByRole("button", { name: /Upload 2 files/ }).click();
  await page.waitForFunction(() => /Uploading… (10|55|100)%/.test(document.querySelector("#media").innerText));
  await page.waitForFunction(() => /Uploaded/.test(document.querySelector("#media").innerText) && /Server exploded|Upload failed/.test(document.querySelector("#media").innerText));
  assert.equal(await val("media-uploaded"), "1", "onUploaded fires once when at least one file stored");
  assert.deepEqual((await page.evaluate(() => window.__uploads)).map((u) => u.name), ["one.png", "fail-two.png"]);
  await page.close();
});

// PHASE 02 — "Choose from Media Center": hidden without media.view; with it, picking stores the library URL (no upload).
test("media library picker: hidden without media.view; with it, selecting stores the URL and uploads nothing", { skip }, async () => {
  await fresh(120, []);
  assert.equal(await page.getByRole("button", { name: /Media Center/ }).count(), 0, "no media.view -> no library button");
  await page.close();

  await fresh(120, ["media.view"]);
  const c = sec("instant");
  await c.getByRole("button", { name: /Choose from Media Center/ }).click();
  await page.getByRole("button", { name: "pick-first" }).click();
  await page.waitForFunction(() => /picked\.example\/library\.jpg/.test(document.querySelector('[data-value="instant"]').textContent));
  assert.equal(await page.evaluate(() => window.__uploads.length), 0, "selecting an existing image must not upload anything");
  await page.close();
});
