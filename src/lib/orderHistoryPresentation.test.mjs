import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("order details renders one event timeline instead of the legacy audit log and event log side by side", () => {
  const page = readFileSync(new URL("../app/admin/sales/orders/[id]/page.tsx", import.meta.url), "utf8");
  assert.equal((page.match(/<OrderAuditTimeline\b/g) ?? []).length, 1);
  assert.doesNotMatch(page, /useOrderHistory|describeHistory\(/);
});

test("customer order details use the public order number and current status label", () => {
  const page = readFileSync(new URL("../app/(pages)/account/orders/[id]/page.tsx", import.meta.url), "utf8");
  assert.match(page, /Order #\{order\.orderNumber\}/);
  assert.match(page, /\{statusStyle\.label\}/);
  assert.doesNotMatch(page, /Order #\{order\.id\}/);
});

test("customer order details show the persisted offer breakdown and keep the legacy price fallback", () => {
  const page = readFileSync(new URL("../app/(pages)/account/orders/[id]/page.tsx", import.meta.url), "utf8");
  assert.match(page, /orderItemPricingBreakdown\(item\)/);
  assert.match(page, /Original price:/);
  assert.match(page, /pricing\.offerLabel/);
  assert.match(page, /Final selling price:/);
  assert.match(page, /Number\(item\.lineTotal\)/);
});
