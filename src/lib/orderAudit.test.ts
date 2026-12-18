// Plain-assert tests (run with: npx tsx src/lib/orderAudit.test.ts)
import assert from "node:assert/strict";
import { actorLabel, changeLines, detailWithheld, eventLabel, sourceLabel } from "./orderAudit.ts";

const ev = (o: any) => ({ id: "1", type: "DETAILS_EDITED", createdAt: "2027-01-01T00:00:00Z", ...o });

assert.equal(eventLabel("OFFLOADED"), "Order offloaded");
assert.equal(eventLabel("SOMETHING_NEW"), "SOMETHING_NEW", "unknown types are shown, not hidden");
assert.equal(sourceLabel(ev({ channel: "THIRD_PARTY", metadata: { source: { via: "BULK_CSV" } } })), "Third-party · Bulk CSV");
assert.equal(sourceLabel(ev({ channel: "WEBSITE" })), "Website");
assert.equal(sourceLabel(ev({})), "");
assert.equal(actorLabel(ev({ actor: { id: "u", name: "Mina" } })), "Mina");
assert.equal(actorLabel(ev({ actorType: "CUSTOMER" })), "Customer");
assert.equal(actorLabel(ev({ actorType: "ADMIN", actorId: "gone" })), "Staff (removed user)");
assert.equal(actorLabel(ev({ actorType: "SYSTEM", actorId: null })), "System");

assert.deepEqual(
  changeLines(ev({ type: "STATUS_CHANGED", fromStatus: "PENDING", toStatus: "CONFIRMED" })),
  ["Status: PENDING → CONFIRMED"],
);
assert.deepEqual(
  changeLines(ev({ metadata: { fieldChanges: [{ field: "customerPhone", from: "***222", to: "***000" }] } })),
  ["Phone: ***222 → ***000"],
);
assert.deepEqual(
  changeLines(ev({ type: "ITEMS_EDITED", metadata: { totals: { before: { total: 160, subtotal: 100 }, after: { total: 150, subtotal: 100 } }, changes: [{ kind: "QUANTITY_CHANGED", from: 1, to: 2, name: "Shirt" }], priceChanges: [{ variationId: "v", from: 100, to: 90 }] } })),
  ["Total: 160 → 150", "Unit price: 100 → 90", "Shirt: qty 1 → 2"],
);
assert.deepEqual(changeLines(ev({ metadata: { detailRedacted: true } })), [], "withheld detail renders nothing, not an error");
assert.equal(detailWithheld(ev({ metadata: { detailRedacted: true } })), true);
assert.equal(detailWithheld(ev({})), false);
// offloaded / restored events carry package info but no field diffs
assert.deepEqual(changeLines(ev({ type: "OFFLOADED", metadata: { packageCode: "P1" } })), []);
console.log("orderAudit tests passed");
