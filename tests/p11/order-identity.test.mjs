import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { identityOf, courierOf, hasCourierData, safeTrackingUrl } from "../../src/lib/orderIdentity.ts";

const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

test("website order: CartStacks Scale platform, platform order id = internal number", () => {
  const id = identityOf({ orderNumber: "BK-1", externalOrderNumber: null });
  assert.deepEqual(id, { platformName: "CartStacks Scale", platformOrderId: "BK-1", orderNumber: "BK-1", externalOrderNumber: null, kind: "WEBSITE", derived: true });
});

test("third-party order without an `identity` block is derived from legacy columns", () => {
  const id = identityOf({ orderNumber: "BK-7", importSource: "Daraz", externalOrderId: "DZ-5", externalOrderNumber: "DZ-5" });
  assert.equal(id.platformName, "Daraz");
  assert.equal(id.platformOrderId, "DZ-5");
  assert.equal(id.orderNumber, "BK-7");
  assert.equal(id.externalOrderNumber, "DZ-5");
  assert.equal(id.kind, "THIRD_PARTY");
});

test("the API's identity block wins over derivation, and the four facts stay separate", () => {
  const id = identityOf({ orderNumber: "x", identity: { platformName: "Facebook shop", platformOrderId: "FB-1", orderNumber: "BK-9", externalOrderNumber: "EXT-9", kind: "THIRD_PARTY", derived: false } });
  assert.deepEqual([id.platformName, id.platformOrderId, id.orderNumber, id.externalOrderNumber, id.derived], ["Facebook shop", "FB-1", "BK-9", "EXT-9", false]);
});

test("courier fields are empty by default and read from either the courier block or the raw columns", () => {
  assert.equal(hasCourierData({ orderNumber: "BK-1" }), false);
  assert.equal(hasCourierData({ trackingNumber: "T1" }), true);
  assert.equal(courierOf({ courier: { consignmentId: "C9" } }).consignmentId, "C9");
  assert.equal(courierOf({ courierConsignmentId: "C1" }).consignmentId, "C1");
});

test("only http(s) tracking links are rendered as links", () => {
  assert.equal(safeTrackingUrl("https://track.example/1"), "https://track.example/1");
  assert.equal(safeTrackingUrl("javascript:alert(1)"), null);
  assert.equal(safeTrackingUrl("not a url"), null);
  assert.equal(safeTrackingUrl(null), null);
});

test("11EE wiring: endpoints, service, hook, identity card on the detail page and a Platform order ID column in the unified order list", () => {
  const e = src("lib/endpoints.ts");
  assert.match(e, /platforms: "\/v1\/orders\/platforms"/);
  assert.match(e, /identity: "\/v1\/orders\/identity"/);
  const svc = src("services/ordersService.ts");
  assert.match(svc, /listPlatforms: async/);
  assert.match(svc, /lookupIdentity: async \(platform: string, platformOrderId: string\)/);
  assert.match(src("hooks/useOrders.ts"), /export const useOrderPlatforms/);
  const page = src("app/admin/sales/orders/[id]/page.tsx");
  assert.match(page, /<OrderIdentityCard order=\{order\} \/>/);
  const card = src("app/admin/sales/_components/OrderComp/OrderIdentityCard.tsx");
  for (const label of ["Platform", "Platform order ID", "Internal order number", "External order number", "Tracking number"]) assert.ok(card.includes(`label="${label}"`), label);
  // 11EK: the third-party list was merged into the unified All Orders table, which carries the column
  assert.match(src("app/admin/sales/_components/OrderComp/OrderTable.tsx"), /title: "Platform order ID"/);
});
