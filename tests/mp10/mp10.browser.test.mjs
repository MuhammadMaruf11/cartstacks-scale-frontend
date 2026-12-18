// Mini Phase 10 - REAL-BROWSER tests of the inline editor (headless Chromium via Playwright). Run: node --test tests/mp10/mp10.browser.test.mjs
// REAL (bundled from project source): InlineNumberEditor, useInlineEditor, lib/inlineProductEdit (incl. replaceProductRow), Tailwind.
// STAND-INS: the server (window.__server, scripted per test) and the react-query cache (page state patched by the real replaceProductRow).
// NOT COVERED: antd ProductTable / Popover / Next routing (antd is not installed here), real backend, real devices.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { have, build, resolveTool } from "./browser/build.mjs";

const AVAILABLE = have();
const skip = AVAILABLE ? false : "esbuild / react / tailwindcss / playwright not installed in this environment";
let browser, bundle;
before(async () => {
  if (!AVAILABLE) return;
  const pw = await import(pathToFileURL(resolveTool("playwright")).href);
  const { chromium } = pw.chromium ? pw : pw.default;
  bundle = await build();
  browser = await chromium.launch();
});
after(async () => browser?.close());

async function open(query = "", { width = 1280, height = 800, server } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height } });
  const page = await ctx.newPage();
  await page.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (u.pathname === "/app.js") return route.fulfill({ contentType: "text/javascript", body: bundle.js });
    return route.fulfill({ contentType: "text/html", body: bundle.html });
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(() => { window.__calls = []; });
  if (server) await page.addInitScript(server);
  await page.goto(`http://app.test/?${query}`);
  await page.waitForSelector("[data-testid=row-p1]");
  return { page, ctx, errors };
}
const SERVER_OK = () => {
  // authoritative server: applies the value and answers with the product row
  window.__server = async (kind, pid, vid, p) => {
    window.__calls.push({ kind, pid, vid, ...p });
    const row = pid === "p1" ? { id: "p1", name: "Tee", variations: [{ id: "v1", price: kind === "price" ? p.value : 1000, stock: kind === "stock" ? p.value : 10 }] } : { id: pid };
    return { product: row };
  };
};

test("pencil -> input -> Save: the list shows the SERVER's value; other rows, search, selection untouched", { skip }, async () => {
  const { page, ctx, errors } = await open("", { server: SERVER_OK });
  await page.fill("[data-testid=search]", "te");
  await page.click("[data-testid=price-p1] button[aria-label='Edit sell price']");
  const input = page.locator("[data-testid=price-p1] input");
  assert.equal(await input.inputValue(), "1000");
  await input.fill("1250");
  await page.click("[data-testid=price-p1] button[aria-label='Save sell price']");
  await page.waitForFunction(() => document.querySelector("[data-testid=price-val-p1]")?.textContent === "৳1250");
  assert.equal(await page.textContent("[data-testid=price-val-p2]"), "৳500");
  assert.equal(await page.inputValue("[data-testid=search]"), "te");
  assert.equal(await page.textContent("[data-testid=selected]"), "p2");
  assert.equal(await page.locator("[data-testid=price-p1] [role=status]").innerText(), "Saved");
  const calls = await page.evaluate(() => window.__calls);
  assert.deepEqual(calls.map((c) => [c.kind, c.value, c.expected]), [["price", 1250, 1000]]);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("stock: Enter saves; request carries a request id; cell and Stock editor are independent of Price", { skip }, async () => {
  const { page, ctx } = await open("", { server: SERVER_OK });
  await page.click("[data-testid=stock-p1] button[aria-label='Edit stock']");
  await page.fill("[data-testid=stock-p1] input", "4");
  await page.press("[data-testid=stock-p1] input", "Enter");
  await page.waitForFunction(() => document.querySelector("[data-testid=stock-val-p1]")?.textContent === "4 in stock");
  assert.equal(await page.locator("[data-testid=price-p1] input").count(), 0, "price editor not opened");
  const c = (await page.evaluate(() => window.__calls))[0];
  assert.deepEqual([c.kind, c.value, c.expected], ["stock", 4, 10]);
  assert.ok(c.requestId.length >= 8);
  await ctx.close();
});

test("cancel (button and Escape) restores the display and sends nothing", { skip }, async () => {
  const { page, ctx } = await open("", { server: SERVER_OK });
  await page.click("[data-testid=stock-p1] button[aria-label='Edit stock']");
  await page.fill("[data-testid=stock-p1] input", "99");
  await page.click("[data-testid=stock-p1] button[aria-label='Cancel editing stock']");
  assert.equal(await page.textContent("[data-testid=stock-val-p1]"), "10 in stock");
  await page.click("[data-testid=price-p1] button[aria-label='Edit sell price']");
  await page.fill("[data-testid=price-p1] input", "5");
  await page.press("[data-testid=price-p1] input", "Escape");
  assert.equal(await page.textContent("[data-testid=price-val-p1]"), "৳1000");
  assert.equal((await page.evaluate(() => window.__calls)).length, 0);
  await ctx.close();
});

test("invalid values show an accessible error and send nothing: decimal price, negative price, decimal / negative / text stock", { skip }, async () => {
  const { page, ctx } = await open("", { server: SERVER_OK });
  const tryIt = async (kind, label, text, re) => {
    await page.click(`[data-testid=${kind}-p1] button[aria-label='Edit ${label}']`);
    await page.fill(`[data-testid=${kind}-p1] input`, text);
    await page.click(`[data-testid=${kind}-p1] button[aria-label='Save ${label}']`);
    const alert = page.locator(`[data-testid=${kind}-p1] [role=alert]`);
    assert.match(await alert.innerText(), re, `${kind} ${text}`);
    assert.equal(await page.locator(`[data-testid=${kind}-p1] input`).getAttribute("aria-invalid"), "true");
    await page.click(`[data-testid=${kind}-p1] button[aria-label='Cancel editing ${label}']`);
  };
  await tryIt("price", "sell price", "12.5", /decimals/);
  await tryIt("price", "sell price", "-10", /negative/);
  await tryIt("stock", "stock", "2.5", /decimals/);
  await tryIt("stock", "stock", "-1", /negative/);
  await tryIt("stock", "stock", "abc", /whole number/);
  assert.equal((await page.evaluate(() => window.__calls)).length, 0);
  await ctx.close();
});

test("loading state: spinner + disabled controls, and a double click / Enter spam sends ONE request", { skip }, async () => {
  const { page, ctx } = await open("", {
    server: () => {
      window.__server = (kind, pid, vid, p) => { window.__calls.push({ kind, ...p }); return new Promise((res) => (window.__release = () => res({ product: { id: "p1", name: "Tee", variations: [{ id: "v1", price: 1000, stock: p.value }] } }))); };
    },
  });
  await page.click("[data-testid=stock-p1] button[aria-label='Edit stock']");
  await page.fill("[data-testid=stock-p1] input", "6");
  const save = page.locator("[data-testid=stock-p1] button[type=submit]");
  await save.dblclick();
  await page.press("[data-testid=stock-p1] input", "Enter").catch(() => {});
  await page.waitForSelector("[data-testid=inline-spinner]");
  assert.equal(await save.isDisabled(), true);
  assert.equal(await page.locator("[data-testid=stock-p1] button[aria-label^='Cancel']").isDisabled(), true);
  assert.equal(await page.locator("[data-testid=stock-p1] input").isDisabled(), true);
  assert.equal((await page.evaluate(() => window.__calls)).length, 1);
  await page.evaluate(() => window.__release());
  await page.waitForFunction(() => document.querySelector("[data-testid=stock-val-p1]")?.textContent === "6 in stock");
  assert.equal((await page.evaluate(() => window.__calls)).length, 1);
  await ctx.close();
});

test("server error keeps the editor open with the message; retry after a network failure reuses the request id", { skip }, async () => {
  const { page, ctx } = await open("", {
    server: () => {
      let n = 0;
      window.__server = async (kind, pid, vid, p) => {
        window.__calls.push({ kind, ...p });
        if (++n === 1) throw new Error("Network Error");
        return { product: { id: "p1", name: "Tee", variations: [{ id: "v1", price: 1000, stock: p.value }] } };
      };
    },
  });
  await page.click("[data-testid=stock-p1] button[aria-label='Edit stock']");
  await page.fill("[data-testid=stock-p1] input", "8");
  await page.click("[data-testid=stock-p1] button[type=submit]");
  await page.waitForSelector("[data-testid=stock-p1] [role=alert]");
  assert.match(await page.locator("[data-testid=stock-p1] [role=alert]").innerText(), /not confirmed/);
  assert.equal(await page.locator("[data-testid=stock-p1] input").inputValue(), "8");
  await page.click("[data-testid=stock-p1] button[type=submit]");
  await page.waitForFunction(() => document.querySelector("[data-testid=stock-val-p1]")?.textContent === "8 in stock");
  const calls = await page.evaluate(() => window.__calls);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].requestId, calls[1].requestId);
  await ctx.close();
});

test("stale conflict: the editor closes, shows the latest server value and a message; nothing is overwritten", { skip }, async () => {
  const { page, ctx } = await open("", {
    server: () => {
      window.__server = async () => {
        const e = new Error("conflict");
        e.response = { status: 409, data: { code: "STALE_STOCK", message: "Stock changed since you opened it.", current: 7, product: { id: "p1", name: "Tee", variations: [{ id: "v1", price: 1000, stock: 7 }] } } };
        throw e;
      };
    },
  });
  await page.click("[data-testid=stock-p1] button[aria-label='Edit stock']");
  await page.fill("[data-testid=stock-p1] input", "50");
  await page.click("[data-testid=stock-p1] button[type=submit]");
  await page.waitForFunction(() => document.querySelector("[data-testid=stock-val-p1]")?.textContent === "7 in stock");
  assert.match(await page.locator("[data-testid=stock-p1] [role=alert]").innerText(), /changed since you opened/);
  await ctx.close();
});

test("without permission: no pencil, no input anywhere - just the plain values", { skip }, async () => {
  const { page, ctx } = await open("edit=0", { server: SERVER_OK });
  assert.equal(await page.locator("[data-inline-editor]").count(), 0);
  assert.equal(await page.locator("button[aria-label^='Edit']").count(), 0);
  assert.equal(await page.textContent("[data-testid=price-val-p1]"), "৳1000");
  await ctx.close();
});

test("mobile: usable at 320-430px - touch targets >= 32px, nothing overflows horizontally, input fits", { skip }, async () => {
  for (const w of [320, 360, 390, 430]) {
    const { page, ctx } = await open("", { width: w, height: 800, server: SERVER_OK });
    const pencil = page.locator("[data-testid=stock-p1] button[aria-label='Edit stock']");
    const box = await pencil.boundingBox();
    assert.ok(box.width >= 32 && box.height >= 32, `pencil ${box.width}x${box.height} @${w}`);
    await pencil.click();
    for (const sel of ["input", "button[type=submit]", "button[aria-label^='Cancel']"]) {
      const b = await page.locator(`[data-testid=stock-p1] ${sel}`).boundingBox();
      assert.ok(b.x >= 0 && b.x + b.width <= w, `${sel} inside viewport @${w}`);
      assert.ok(b.height >= 32, `${sel} height @${w}`);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `no horizontal scroll @${w}`);
    await ctx.close();
  }
});
