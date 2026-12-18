// Phase 11CC-D — Delete action for eligible orders (list + detail).
// Run with: npx tsx --test tests/p11/order-delete-ui.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canDeleteOrder, cleanDeleteReason, isImportedOrder, DELETE_REASON_MAX } from "../../src/lib/orderDelete.ts";
import { deriveOrderAccess } from "../../src/lib/orderAccess.ts";
import { deletedOrdersParams, canViewDeletedOrders, deletedByLabel, isOrderDeleted } from "../../src/lib/deletedOrders.ts";
import { lifecycleErrorMessage } from "../../src/lib/orderLifecycleError.ts";

const src = (rel) => readFileSync(new URL(`../../src/${rel}`, import.meta.url), "utf8");

const cancelled = { status: "CANCELLED", importSource: null, creationChannel: "WEBSITE", deletedAt: null };

// ---------------------------------------------------------------------------------------------------------------
// Eligibility (mirrors OrdersService.remove)
// ---------------------------------------------------------------------------------------------------------------

test("a live, cancelled, non-imported order is deletable only with orders.delete", () => {
  assert.equal(canDeleteOrder(cancelled, true), true);
  assert.equal(canDeleteOrder(cancelled, false), false);
});

test("the permission comes from orders.delete alone (cancel does not imply delete)", () => {
  const has = (...keys) => (k) => keys.includes(k);
  assert.equal(canDeleteOrder(cancelled, deriveOrderAccess(has("orders.delete")).canDelete), true);
  assert.equal(canDeleteOrder(cancelled, deriveOrderAccess(has("orders.cancel", "orders.view")).canDelete), false);
});

test("only CANCELLED orders are eligible — every other status is refused", () => {
  const others = [
    "PENDING", "CONFIRMED", "PROCESSING", "READY_TO_SHIP", "SHIPPED", "COMPLETED", "DELIVERED",
    "RETURNED", "REFUNDED", "FAILED_DELIVERY", "",
  ];
  for (const status of others) {
    assert.equal(canDeleteOrder({ ...cancelled, status }, true), false, status || "(empty status)");
  }
  assert.equal(canDeleteOrder({ ...cancelled, status: undefined }, true), false);
});

test("11EG: third-party (imported) orders: deletable when CANCELLED, or PENDING with no payment; nothing else", () => {
  const imp = { ...cancelled, importSource: "daraz" };
  assert.equal(canDeleteOrder(imp, true), true); // cancelled
  assert.equal(canDeleteOrder({ ...imp, creationChannel: "CSV_IMPORT" }, true), true);
  assert.equal(canDeleteOrder({ ...imp, creationChannel: "THIRD_PARTY", importSource: null }, true), true);
  assert.equal(canDeleteOrder({ ...imp, status: "PENDING", paymentStatus: "UNPAID" }, true), true);
  assert.equal(canDeleteOrder({ ...imp, status: "PENDING", paymentStatus: "PAID" }, true), false);
  assert.equal(canDeleteOrder({ ...imp, status: "PENDING" }, true), false); // payment status unknown: not offered
  for (const status of ["CONFIRMED", "PROCESSING", "READY_TO_SHIP", "SHIPPED", "COMPLETED", "RETURNED", "REFUNDED", "FAILED_DELIVERY"]) {
    assert.equal(canDeleteOrder({ ...imp, status, paymentStatus: "UNPAID" }, true), false, status);
  }
  assert.equal(isImportedOrder({ importSource: "daraz" }), true);
  assert.equal(isImportedOrder({ creationChannel: "CSV_IMPORT" }), true);
  assert.equal(isImportedOrder({ creationChannel: "THIRD_PARTY" }), true); // matches the server's isStockNeutralOrder
  assert.equal(isImportedOrder({ creationChannel: "WEBSITE" }), false);
  assert.equal(isImportedOrder(null), false);
});

test("a PENDING website order is still never offered Delete (it holds reserved stock)", () => {
  assert.equal(canDeleteOrder({ ...cancelled, status: "PENDING", paymentStatus: "UNPAID" }, true), false);
});

test("other creation channels stay eligible when cancelled", () => {
  for (const creationChannel of ["WEBSITE", "ADMIN", "THIRD_PARTY", null, undefined]) {
    assert.equal(canDeleteOrder({ ...cancelled, creationChannel }, true), true, String(creationChannel));
  }
});

test("an already-deleted order is not offered Delete", () => {
  assert.equal(canDeleteOrder({ ...cancelled, deletedAt: "2026-11-18T00:00:00.000Z" }, true), false);
});

test("a missing order is never deletable", () => {
  assert.equal(canDeleteOrder(null, true), false);
  assert.equal(canDeleteOrder(undefined, true), false);
});

// ---------------------------------------------------------------------------------------------------------------
// Optional reason
// ---------------------------------------------------------------------------------------------------------------

test("the reason is trimmed, optional, and capped at the API limit (500)", () => {
  assert.equal(DELETE_REASON_MAX, 500);
  assert.equal(cleanDeleteReason("  duplicate order  "), "duplicate order");
  assert.equal(cleanDeleteReason(""), undefined);
  assert.equal(cleanDeleteReason("   \n\t "), undefined);
  assert.equal(cleanDeleteReason(undefined), undefined);
  assert.equal(cleanDeleteReason(null), undefined);
  assert.equal(cleanDeleteReason("x".repeat(900))?.length, 500);
});

test("the delete DTO limit on the backend is the same 500 the UI enforces", () => {
  const dto = readFileSync(new URL("../../../backend/src/modules/orders/dto/delete-order.dto.ts", import.meta.url), "utf8");
  assert.match(dto, /MaxLength\(500\)/);
});

test("the service sends a body only when a reason was given", () => {
  const svc = src("services/ordersService.ts");
  assert.match(svc, /delete: async \(id: string, reason\?: string\)/);
  assert.match(svc, /cleanDeleteReason\(reason\)/);
  assert.match(svc, /clean \? \{ data: \{ reason: clean \} \} : undefined/);
});

// ---------------------------------------------------------------------------------------------------------------
// Wiring: list, detail, confirmation, refresh
// ---------------------------------------------------------------------------------------------------------------

test("the order list row offers Delete only through canDeleteOrder(record, canDelete)", () => {
  const t = src("app/admin/sales/_components/OrderComp/OrderTable.tsx");
  assert.match(t, /const access = useOrderAccess\(\)/);
  assert.match(t, /const act = rowActions\(record, access\)/);
  assert.match(t, /act\.delete && \(/);
  // the button only opens the confirmation; it never deletes directly
  assert.match(t, /onClick=\{\(\) => setDeleteTarget\(record\)\}/);
  assert.doesNotMatch(t, /useDeleteOrder|\.mutate\(/);
  assert.match(t, /<DeleteOrderModal/);
});

test("the list rows carry the fields the eligibility check needs", () => {
  const idx = src("app/admin/sales/_components/OrderComp/index.tsx");
  assert.match(idx, /importSource: o\.importSource \?\? null/);
  assert.match(idx, /creationChannel: o\.creationChannel \?\? null/);
  assert.match(idx, /deletedAt: o\.deletedAt \?\? null/);
  assert.match(idx, /status: o\.status/);
});

test("the backend list select returns importSource and creationChannel (so imported rows can be hidden)", () => {
  const svc = readFileSync(new URL("../../../backend/src/modules/orders/orders.service.ts", import.meta.url), "utf8");
  const list = svc.slice(svc.indexOf("async findAll("), svc.indexOf("async findByCustomer("));
  assert.match(list, /importSource: true,/);
  assert.match(list, /creationChannel: true,/);
});

test("the confirmation modal asks for confirmation, offers an optional capped reason, and sends it", () => {
  const m = src("app/admin/sales/_components/OrderComp/DeleteOrderModal.tsx");
  assert.match(m, /okText="Delete order"/);
  assert.match(m, /Input\.TextArea/);
  assert.match(m, /maxLength=\{DELETE_REASON_MAX\}/);
  assert.match(m, /del\.mutate\(\s*\{ id: order\.id, reason \}/);
  // no accidental dismiss while the request is in flight, and nothing is deleted until OK is pressed
  assert.match(m, /maskClosable=\{false\}|mask=\{\{ closable: false \}\}/); // 12CF: antd 5.x+ spelling of the same rule
  assert.match(m, /confirmLoading=\{del\.isPending\}/);
  // the reason resets every time the dialog opens
  assert.match(m, /if \(open\) setReason\(""\)/);
});

test("the delete hook refreshes the order list (and dashboard) on success, and the list on failure", () => {
  const h = src("hooks/useOrders.ts");
  const hook = h.slice(h.indexOf("export const useDeleteOrder"), h.indexOf("export const useUpdateOrderItems"));
  assert.match(hook, /mutationFn: \(\{ id, reason \}: \{ id: string; reason\?: string \}\) => ordersService\.delete\(id, reason\)/);
  const onSuccess = hook.slice(hook.indexOf("onSuccess"), hook.indexOf("onError"));
  assert.match(onSuccess, /invalidateQueries\(\{ queryKey: \["orders"\] \}\)/);
  assert.match(onSuccess, /invalidateQueries\(\{ queryKey: \["dashboard"\] \}\)/);
  const onError = hook.slice(hook.indexOf("onError"));
  assert.match(onError, /invalidateQueries\(\{ queryKey: \["orders"\] \}\)/);
});

test("the list steps back a page when its last row on page > 1 was deleted", () => {
  const idx = src("app/admin/sales/_components/OrderComp/index.tsx");
  assert.match(idx, /onOrderDeleted=\{\(\) => \{\s*if \(rows\.length <= 1 && page > 1\) setPage\(page - 1\);/);
});

test("the detail page uses the same helper and modal, and returns to the list after deleting", () => {
  const p = src("app/admin/sales/orders/[id]/page.tsx");
  assert.match(p, /const showDelete = canDeleteOrder\(order, canDelete\)/);
  assert.match(p, /\{showDelete && \(\s*<Button danger icon=\{<DeleteOutlined \/>\} onClick=\{\(\) => setDeleteOpen\(true\)\}/);
  assert.match(p, /onDeleted=\{\(\) => router\.push\("\/admin\/sales\/orders"\)\}/);
  // the old one-click Popconfirm delete (no reason) is gone
  // (11EG: the only Popconfirm left on the page is the Restore confirmation of a deleted order)
  assert.doesNotMatch(p, /useDeleteOrder/);
});

test("restore button is still gated per row on orders.restore, and the trash view uses the dedicated deleted list (11ED-A)", () => {
  const d = src("app/admin/sales/_components/OrderComp/DeletedOrdersComp.tsx");
  assert.match(d, /useRestoreOrder/);
  assert.match(d, /canRestoreRow\(r, canRestore\)/);
  assert.match(d, /useDeletedOrders\(deletedOrdersParams\(/);
  assert.doesNotMatch(d, /useOrders\(/);
  assert.match(d, /canViewDeletedOrders\(access\)/);
  assert.match(d, /title: "Deleted by"/);
  assert.match(d, /title="Restore this order\?"/); // restore confirmation
});

test("11ED-A: the deleted list endpoint, service method and hook are wired and the normal list has no deleted switch", () => {
  assert.match(src("lib/endpoints.ts"), /deleted: "\/v1\/orders\/deleted"/);
  const svc = src("services/ordersService.ts");
  assert.match(svc, /listDeleted: async/);
  assert.match(svc, /clientApi\.get\(endpoints\.orders\.deleted/);
  assert.doesNotMatch(svc, /deleted\?: "only" \| "include"/);
  const h = src("hooks/useOrders.ts");
  assert.match(h, /export const useDeletedOrders/);
  assert.match(h, /ordersService\.listDeleted\(params\)/);
  assert.doesNotMatch(h, /deleted\?: "only" \| "include"/);
});

test("11ED-A: deletedOrdersParams no longer sends deleted=only; access is orders.restore OR orders.delete", () => {
  const p = deletedOrdersParams(2, 20, "  rahim ");
  assert.deepEqual(p, { page: 2, limit: 20, search: "rahim", sortBy: "createdAt", sortOrder: "desc" });
  assert.equal("deleted" in p, false);
  assert.equal(deletedOrdersParams(1, 20, "  ").search, undefined);
  const has = (...k) => (key) => k.includes(key);
  const acc = (...k) => deriveOrderAccess(has(...k));
  assert.equal(canViewDeletedOrders(acc("orders.restore")), true);
  assert.equal(canViewDeletedOrders(acc("orders.delete")), true);
  assert.equal(canViewDeletedOrders(acc("orders.view", "orders.update", "orders.cancel")), false);
});

test("11ED-A: deleted-by label and isOrderDeleted", () => {
  assert.equal(deletedByLabel({ deletedByName: "Rahim Admin", deletedById: "u1" }), "Rahim Admin");
  assert.equal(deletedByLabel({ deletedByName: null, deletedById: "gone" }), "Unknown user");
  assert.equal(deletedByLabel({}), "—");
  assert.equal(isOrderDeleted({ deletedAt: "2026-11-20T00:00:00Z" }), true);
  assert.equal(isOrderDeleted({ deletedAt: null }), false);
  assert.equal(isOrderDeleted(null), false);
});

test("11ED-A: delete/restore error messages for 400/403/404/409 and the fallback", () => {
  const m = lifecycleErrorMessage;
  assert.match(m(403, "Forbidden", "delete"), /permission.*orders\.delete/);
  assert.match(m(403, "Forbidden", "restore"), /permission.*orders\.restore/);
  assert.match(m(404, "Order not found", "restore"), /no longer exists/);
  assert.match(m(409, "Order BK-1 is already deleted.", "delete"), /already deleted\. The list has been refreshed/);
  assert.match(m(409, "", "restore"), /already restored or changed/);
  assert.equal(m(400, "Only cancelled orders can be deleted", "delete"), "Only cancelled orders can be deleted");
  assert.match(m(400, "", "delete"), /could not be deleted/);
  assert.equal(m(undefined, "", "restore"), "Failed to restore the order");
});

test("11ED-A: both hooks use the status-aware messages; restore also refreshes the list on error", () => {
  const h = src("hooks/useOrders.ts");
  const restore = h.slice(h.indexOf("export const useRestoreOrder"), h.indexOf("export const useDeleteOrder"));
  assert.match(restore, /lifecycleErrorMessage\(apiErrorStatus\(err\), apiErrorMessage\(err, ""\), "restore"\)/);
  assert.match(restore.slice(restore.indexOf("onError")), /invalidateQueries\(\{ queryKey: \["orders"\] \}\)/);
  const del = h.slice(h.indexOf("export const useDeleteOrder"), h.indexOf("export const useUpdateOrderItems"));
  assert.match(del, /lifecycleErrorMessage\(apiErrorStatus\(err\), apiErrorMessage\(err, ""\), "delete"\)/);
});

test("11ED-A: the detail page hides every operational action when the order is deleted", () => {
  const p = src("app/admin/sales/orders/[id]/page.tsx");
  assert.match(p, /const isDeleted = isOrderDeleted\(order\)/);
  // 11EK: the items modal is gone; "Edit order" (unified edit screen) is offered only when rowActions allows it, and rowActions
  // never offers edit for a deleted order
  assert.match(p, /act\.edit && \(\s*<Button size="small"/);
  assert.doesNotMatch(p, /EditOrderItemsModal/);
  assert.match(p, /canUseUpdateDialog && !isDeleted/);
  assert.match(p, /isFailed && !isDeleted/);
  assert.match(p, /!isDeleted &&\s*hasPermission\("payments\.refund"\)/);
  assert.match(p, /!isDeleted &&\s*INVOICE_ISSUE_STATUSES/);
  assert.match(p, /This order is deleted/);
});
