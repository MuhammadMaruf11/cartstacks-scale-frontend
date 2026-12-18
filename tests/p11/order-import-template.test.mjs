// Phase 11DC — order import template / sample downloads (UI wiring).
// Run with: npx tsx --test tests/p11/order-import-template.test.mjs
// The generated CSV content itself is tested in the backend (order-import-template.util.spec.ts).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = (rel) => readFileSync(new URL(`../../src/${rel}`, import.meta.url), "utf8");
const backend = (rel) => readFileSync(new URL(`../../../backend/src/${rel}`, import.meta.url), "utf8");

test("endpoints point at the template and sample routes under orders/imports", () => {
  const e = src("lib/endpoints.ts");
  assert.match(e, /template: "\/v1\/orders\/imports\/template"/);
  assert.match(e, /sample: "\/v1\/orders\/imports\/sample"/);
});

test("the service downloads through the endpoint constants as a blob", () => {
  const s = src("services/ordersService.ts");
  assert.match(s, /downloadImportFile: async \(kind: "template" \| "sample"\)/);
  assert.match(s, /endpoints\.orders\.imports\[kind\], \{ responseType: "blob" \}/);
  assert.match(s, /cartstacks-scale-orders-template\.csv/);
  assert.match(s, /cartstacks-scale-orders-sample\.csv/);
});

test("11EK: the Bulk CSV Orders page offers the template and the sample, and the downloads never call preview / confirm", () => {
  const p = src("app/admin/sales/orders/bulk-csv/page.tsx");
  assert.match(p, /download\(E\.template, /);
  assert.match(p, /download\(E\.sample, /);
  assert.match(p, /Download template/);
  assert.match(p, /Download sample/);
  const svc = src("services/orderBulkCsvService.ts");
  const dl = svc.slice(svc.indexOf("download: async"));
  assert.equal(/E\.(preview|confirm|retry|discard)/.test(dl), false);
});
test("backend routes are guarded by orders.import and sit before the ':id' route", () => {
  const c = backend("modules/orders/import/order-import.controller.ts");
  const t = c.indexOf("@Get('template')");
  const s = c.indexOf("@Get('sample')");
  const id = c.indexOf("@Get(':id')");
  assert.ok(t > 0 && s > 0 && id > 0);
  assert.ok(t < id && s < id, "template/sample must be declared before :id");
  for (const at of [t, s]) {
    assert.match(c.slice(at - 140, at), /@RequireAllPermissions\('orders\.import'\)/);
  }
});

test("the frontend's file names match the backend's", () => {
  const u = backend("modules/orders/import/order-import-template.util.ts");
  assert.match(u, /ORDER_IMPORT_TEMPLATE_FILE = 'cartstacks-scale-orders-template\.csv'/);
  assert.match(u, /ORDER_IMPORT_SAMPLE_FILE = 'cartstacks-scale-orders-sample\.csv'/);
});
