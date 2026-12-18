/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { orderFeeLabel } from "@/lib/checkoutPricing";
import { use, useState } from "react";
import {
  Skeleton,
  Tag,
  Descriptions,
  Button,
  Alert,
  Table,
  Popconfirm,
  Input,
  Modal,
  message,
} from "antd";
import {
  EditOutlined,
  DownloadOutlined,
  PrinterOutlined,
  DeleteOutlined,
  FormOutlined,
  UndoOutlined,
} from "@ant-design/icons";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  useCustomerOrderSummary,
  useOrderDetail,
  useRestoreOrder,
  useSetFailedDeliveryStatus,
  useOverrideToProcessing,
  useProcessingOverrideState,
} from "@/hooks/useOrders";
import {
  customerOrdersHref,
  orderCountLabel,
  truncationNote,
} from "@/lib/customerOrderHistory";
import { orderEditHref, rowActions } from "@/lib/orderActions";
import { useOrderAccess } from "@/hooks/useOrderAccess";
import { ordersService } from "@/services/ordersService";
import {
  useDownloadInvoicePdf,
  useCreateInvoice,
} from "@/hooks/usePaymentsInvoices";
import { INVOICE_ISSUE_STATUSES } from "../../_components/types/orderStatusMap";
import {
  SOURCE_TAG_COLOR,
  safeExternalUrl,
  sourceDisplayName,
} from "../../_components/types/orderSource";
import OrderStatusModal from "../../_components/OrderComp/OrderStatusModal";
import { RecordRefundModal } from "../../_components/OrderComp/RecordRefundModal";
import DeleteOrderModal from "../../_components/OrderComp/DeleteOrderModal";
import { canDeleteOrder } from "@/lib/orderDelete";
import { isOrderDeleted } from "@/lib/deletedOrders";
import OrderIdentityCard from "../../_components/OrderComp/OrderIdentityCard";
import { usePermissions } from "@/hooks/usePermissions";
import OrderAuditTimeline from "../../_components/OrderAuditTimeline";
import PrintMenu from "@/components/admin/print/PrintMenu";
import { deriveInvoiceAccess } from "@/lib/invoiceAccess";
import { orderItemPricingBreakdown } from "@/lib/orderItemPricing";
import { useAdminRoleHint } from "@/hooks/useSuperAdminHint";
import {
  canShowOverrideAction,
  confirmCopy,
  invoiceUnchangedWarning,
  overrideEditUnlocked,
  readOverrideState,
  shouldQueryOverride,
  unlockedMessage,
} from "@/lib/processingOverride";
import PrintHistory from "@/components/admin/print/PrintHistory";
import {
  STATUS_TAG_COLOR,
  STATUS_TO_LABEL,
  getStatusDisplayLabel,
  PAYMENT_TAG_COLOR,
  PAYMENT_STATUS_LABEL,
} from "../../_components/types/orderStatusMap";
import Image from "next/image";

const taka = (v: unknown) => `৳${Number(v).toLocaleString("en-BD")}`;

export default function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data, isLoading, isError, refetch } = useOrderDetail(id);
  const setFailed = useSetFailedDeliveryStatus(); // before any early return
  const { mutate: downloadPdf, isPending: isDownloading } =
    useDownloadInvoicePdf();
  const { mutate: issueInvoice, isPending: isIssuing } = useCreateInvoice();
  const order = (data as any)?.data ?? data;
  const [modalOpen, setModalOpen] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"status" | "payment">("status");
  const [paymentMethodOpen, setPaymentMethodOpen] = useState(false);
  const [paymentMethodDraft, setPaymentMethodDraft] = useState("");
  const [paymentMethodSaving, setPaymentMethodSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false); // before any early return
  const { hasPermission } = usePermissions();
  const access = useOrderAccess();
  const canPrint = access.canPrint;
  // 12C-A-F3: dedicated invoice permissions (server-enforced too)
  const invoiceAccess = deriveInvoiceAccess(hasPermission);
  const {
    canView,
    canDelete,
    canImport,
    canUseUpdateDialog,
    isLoading: accessLoading,
  } = access;
  // Mini Phase 05: "N Orders" in Customer Information. Fetched only once the user is known to hold orders.view; the server resolves
  // the customer from this order (registered account or phone number) and applies the same visibility as All Orders.
  const customerSummary = useCustomerOrderSummary(id, {
    enabled: !accessLoading && canView,
  });
  const restore = useRestoreOrder();
  const router = useRouter();
  // MINI PHASE 00G: Super Admin override. The role claim is a DISPLAY hint; the backend decides (403 for anyone else).
  const tokenRoleHint = useAdminRoleHint();
  const canEditPaymentMethod = tokenRoleHint === "SUPER_ADMIN" && hasPermission("orders.update");
  const canEditPaymentStatus = hasPermission("orders.update") || hasPermission("orders.deliver");
  const overrideQ = useProcessingOverrideState(
    id,
    shouldQueryOverride({
      tokenRole: tokenRoleHint,
      orderDeleted: !!order?.deletedAt,
      canView: !accessLoading && canView,
    }),
  );
  const overrideMut = useOverrideToProcessing(id);

  if (!accessLoading && !canView) {
    return (
      <div className="admin-card">
        <Alert
          type="warning"
          showIcon
          title="You don't have permission to view orders."
          description="Ask a Super Admin to grant the “orders.view” permission to your role."
        />
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="admin-card">
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="admin-card flex items-center justify-between">
        <span>
          {isError ? "Could not load this order." : "Order not found."}
        </span>
        {isError && <Button onClick={() => refetch()}>Retry</Button>}
      </div>
    );
  }

  const payments: any[] = Array.isArray(order.payments) ? order.payments : [];
  const items: any[] = Array.isArray(order.items) ? order.items : [];
  const statusLabel = STATUS_TO_LABEL[order.status] ?? order.status;
  const payment = payments[0];
  const paymentMethodText =
    order.paymentMethodSnapshot ||
    (payment?.gateway
      ? String(payment.gateway).toUpperCase()
      : "Cash on Delivery");
  const isCod =
    !order.paymentMethodSnapshot &&
    (!payment || String(payment.gateway).toLowerCase() === "cod");
  const isCancelled = order.status === "CANCELLED";
  const isFailed = order.status === "FAILED_DELIVERY";
  const isImported = !!order.importSource;
  // 11ED-A: a soft-deleted order is read-only here; no operational action is offered (the server refuses them too).
  const isDeleted = isOrderDeleted(order);
  // Items are editable only for PENDING, unpaid website/manual orders (the server enforces this again).
  // Delete / Edit / Restore: same state + permission rules as the list row actions and the server (orderDeleteBlocker:
  // website = Cancelled; third-party = Cancelled, or Pending with no payment).
  const showDelete = canDeleteOrder(order, canDelete);
  const act = rowActions(order, access);
  const overrideState = readOverrideState(overrideQ.data);
  const overrideUnlocked = overrideEditUnlocked(
    overrideState,
    String(order.status),
  );
  const overrideCopy = confirmCopy(String(order.status), !!order.invoice);
  const overrideInvoiceWarning = invoiceUnchangedWarning(
    !!order.invoice,
    overrideUnlocked,
  );

  const rawSummary =
    (customerSummary.data as any)?.data ?? customerSummary.data;
  const summaryTotals = rawSummary?.totals;
  const hasValidSummaryTotals =
    summaryTotals && typeof summaryTotals.orders === "number";
  const summaryNote =
    hasValidSummaryTotals && rawSummary ? truncationNote(rawSummary) : null;

  return (
    <div className="space-y-6">
      <div className="admin-page-header">
        <div className="min-w-0 flex-1">
          <h1 className="admin-page-title">{order.orderNumber}</h1>
          <p className="admin-page-desc">
            {new Date(order.createdAt).toLocaleString()}
            {isImported ? (
              <Tag className="ml-2" color="cyan">
                Imported · {order.importSource}
              </Tag>
            ) : (
              order.createdById && (
                <Tag className="ml-2" color="gold">
                  Created by admin
                </Tag>
              )
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <Tag color={STATUS_TAG_COLOR[statusLabel] ?? "default"}>
            {getStatusDisplayLabel(statusLabel)}
          </Tag>
          <Tag color={PAYMENT_TAG_COLOR[order.paymentStatus] ?? "default"}>
            {isCod ? "COD · " : ""}
            {PAYMENT_STATUS_LABEL[order.paymentStatus] ?? order.paymentStatus}
          </Tag>
          <Button icon={<PrinterOutlined />} onClick={() => window.print()}>
            Print
          </Button>
          {canPrint && !isDeleted && <PrintMenu orderId={order.id} />}
          {canShowOverrideAction({
            tokenRole: tokenRoleHint,
            state: overrideState,
            orderDeleted: isDeleted,
          }) && (
            <Popconfirm
              title={overrideCopy.title}
              description={
                <div className="max-w-xs text-sm">
                  {overrideCopy.description}
                </div>
              }
              okText={overrideCopy.okText}
              okButtonProps={{ danger: true }}
              onConfirm={() => overrideMut.mutate()}
            >
              <Button danger loading={overrideMut.isPending}>
                Move to Processing
              </Button>
            </Popconfirm>
          )}
          {act.edit && (
            <Button
              icon={<FormOutlined />}
              onClick={() => router.push(orderEditHref(order))}
            >
              Edit order
            </Button>
          )}
          {canUseUpdateDialog && !isDeleted && (
            <>
              <Button
                type="primary"
                icon={<EditOutlined />}
                onClick={() => {
                  setModalMode("status");
                  setModalOpen(true);
                }}
              >
                Update status
              </Button>
              <Button
                icon={<EditOutlined />}
                onClick={() => {
                  setModalMode("payment");
                  setModalOpen(true);
                }}
              >
                Update payment
              </Button>
            </>
          )}
          {act.restore && (
            <Popconfirm
              title="Restore this order?"
              description="It returns with the status it had when deleted. Stock is not changed."
              okText="Restore"
              onConfirm={() => restore.mutate(order.id)}
            >
              <Button
                type="primary"
                icon={<UndoOutlined />}
                loading={restore.isPending}
              >
                Restore
              </Button>
            </Popconfirm>
          )}
          {showDelete && (
            <Button
              danger
              icon={<DeleteOutlined />}
              onClick={() => setDeleteOpen(true)}
            >
              Delete
            </Button>
          )}
          <Link href="/admin/sales/orders">
            <Button>Back to orders</Button>
          </Link>
        </div>
      </div>

      {isImported && (
        <Alert
          type="info"
          showIcon
          className="print:hidden"
          title={`Imported order from “${order.importSource}”`}
          description={
            <div className="text-sm">
              <p>
                External order ID: <b>{order.externalOrderId}</b>
                {order.importedAt
                  ? ` · imported ${new Date(order.importedAt).toLocaleString()}`
                  : ""}
              </p>
              <p>
                Reported by the source (kept for reference, not a website status
                or payment): status <b>{order.externalStatus ?? "—"}</b>,
                payment <b>{order.externalPaymentStatus ?? "—"}</b>.
              </p>
              <p>
                Totals and prices are the source’s own. This order did not
                change website stock, coupons or payments, and cancelling it
                does not restock. Use <b>Edit order</b> to correct its details,
                items or platform, or to convert it to a website order.
                {order.importBatchId && canImport ? (
                  <>
                    {" "}
                    <Link href="/admin/sales/orders/bulk-csv">
                      View CSV import history
                    </Link>
                  </>
                ) : null}
              </p>
            </div>
          }
        />
      )}

      {isFailed && !isDeleted && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 print:hidden">
          <span className="text-sm font-medium">Returned parcel:</span>
          <Tag
            color={order.failedDeliveryStatus === "RECEIVED" ? "green" : "gold"}
          >
            {order.failedDeliveryStatus === "RECEIVED" ? "Received" : "Pending"}
          </Tag>
          {order.failedDeliveryStatus !== "RECEIVED" ? (
            <Button
              size="small"
              loading={setFailed.isPending}
              onClick={() =>
                setFailed.mutate({ id: order.id, status: "RECEIVED" })
              }
            >
              Mark as received
            </Button>
          ) : (
            <Button
              size="small"
              loading={setFailed.isPending}
              onClick={() =>
                setFailed.mutate({ id: order.id, status: "PENDING" })
              }
            >
              Mark as pending
            </Button>
          )}
          {order.failedDeliveryUpdatedAt && (
            <span className="text-xs text-text-secondary">
              Updated {new Date(order.failedDeliveryUpdatedAt).toLocaleString()}
            </span>
          )}
        </div>
      )}

      {isDeleted && (
        <Alert
          type="warning"
          showIcon
          title="This order is deleted"
          description={
            act.restore
              ? "It is read-only. Restore it to work on it again."
              : "It is read-only. Restore it from Deleted Orders to work on it again."
          }
        />
      )}
      {isCancelled && (
        <Alert
          type="error"
          showIcon
          title="This order was cancelled"
          description="Its stock was returned to inventory. It can be reopened to Pending (requires the force-process permission)."
        />
      )}
      {isFailed && (
        <Alert
          type="warning"
          showIcon
          title="Delivery failed"
          description="The courier could not deliver this order and its stock was returned to inventory. No cash was collected."
        />
      )}
      {overrideUnlocked && overrideState && (
        <Alert
          type="info"
          showIcon
          className="print:hidden"
          title={unlockedMessage(overrideState).title}
          description={
            <div className="text-sm">
              <p>{unlockedMessage(overrideState).description}</p>
              {overrideInvoiceWarning && (
                <p className="mt-1 font-medium">{overrideInvoiceWarning}</p>
              )}
            </div>
          }
        />
      )}

      <OrderStatusModal
        mode={modalMode}
        order={order}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
      />
      <Modal title="Edit payment method" open={paymentMethodOpen} confirmLoading={paymentMethodSaving} onCancel={() => !paymentMethodSaving && setPaymentMethodOpen(false)} onOk={async () => {
        const value = paymentMethodDraft.trim();
        if (!value || value.length > 40 || paymentMethodSaving) return;
        setPaymentMethodSaving(true);
        try { await ordersService.updatePaymentMethod({ id, paymentMethod: value }); setPaymentMethodOpen(false); await refetch(); message.success("Payment method updated."); }
        catch (err: any) { message.error(err?.response?.data?.message || "Could not update payment method."); }
        finally { setPaymentMethodSaving(false); }
      }}>
        <label className="block">Payment method<Input maxLength={40} value={paymentMethodDraft} onChange={(e) => setPaymentMethodDraft(e.target.value)} /></label>
        <p className="mt-2 text-xs text-text-secondary">Changing the method does not record or confirm a payment. Non-COD orders have no COD fee.</p>
      </Modal>
      <RecordRefundModal
        open={refundOpen}
        onClose={() => setRefundOpen(false)}
        order={order}
      />
      {showDelete && (
        <DeleteOrderModal
          order={order}
          open={deleteOpen}
          onClose={() => setDeleteOpen(false)}
          onDeleted={() => router.push("/admin/sales/orders")}
        />
      )}

      <OrderIdentityCard order={order} />

      <div className="grid md:grid-cols-2 gap-6">
        <div className="admin-card">
          <h2 className="admin-section-title">Customer & Shipping</h2>
          <Descriptions column={1} size="small" bordered>
            <Descriptions.Item label="Name">
              {order.customerName}
            </Descriptions.Item>
            <Descriptions.Item label="Phone">
              {order.customerPhone}
            </Descriptions.Item>
            {order.customerEmail && (
              <Descriptions.Item label="Email">
                {order.customerEmail}
              </Descriptions.Item>
            )}
            <Descriptions.Item label="Delivery address">
              <div className="whitespace-pre-line">{order.shippingAddress}</div>
            </Descriptions.Item>
            {order.deliveryZoneNameSnapshot && (
              <Descriptions.Item label="Delivery destination (zone)">
                {order.deliveryZoneNameSnapshot}
              </Descriptions.Item>
            )}
            <Descriptions.Item label="Order origin (approx., IP-based)">
              {[order.originCity, order.originRegion, order.originCountry]
                .filter(Boolean)
                .join(", ") || (
                <span className="text-text-secondary/60">Unknown</span>
              )}
              {order.originIpMasked && (
                <div className="text-xs text-text-secondary/60">
                  Network {order.originIpMasked} · IP location can be wrong (VPN
                  / mobile networks)
                </div>
              )}
            </Descriptions.Item>
            <Descriptions.Item label="Account">
              {order.customerId ? "Registered customer" : "Guest"}
            </Descriptions.Item>
            <Descriptions.Item label="Orders">
              {customerSummary.isLoading ? (
                <Skeleton.Input
                  active
                  size="small"
                  style={{ width: 90, minWidth: 90, height: 22 }}
                />
              ) : hasValidSummaryTotals ? (
                <>
                  <Link
                    href={customerOrdersHref(order.id)}
                    className="font-medium underline underline-offset-2"
                    aria-label={`View all ${orderCountLabel(summaryTotals.orders)} of this customer`}
                    title="View this customer's order history"
                  >
                    {orderCountLabel(summaryTotals.orders)}
                  </Link>
                  {summaryNote && (
                    <Tag
                      className="ml-2"
                      color="gold"
                      title="The count and the totals are exact; only the browsable list is limited"
                    >
                      {summaryNote}
                    </Tag>
                  )}
                  {(Number(summaryTotals.delivered ?? 0) > 0 ||
                    Number(summaryTotals.failedDelivery ?? 0) > 0) && (
                    <span className="ml-2 text-xs text-text-secondary/70">
                      {Number(summaryTotals.delivered ?? 0)} delivered ·{" "}
                      {Number(summaryTotals.failedDelivery ?? 0)} failed
                      delivery
                    </span>
                  )}
                </>
              ) : (
                <span
                  className="text-text-secondary/60"
                  title={
                    customerSummary.isError
                      ? "Could not load the customer's order count"
                      : undefined
                  }
                >
                  —
                </span>
              )}
            </Descriptions.Item>
            <Descriptions.Item label="Sales platform">
              <Tag
                color={
                  order.sourcePlatform
                    ? SOURCE_TAG_COLOR[order.sourcePlatform]
                    : "default"
                }
              >
                {sourceDisplayName(order)}
              </Tag>
              {safeExternalUrl(order.sourceUrl) && (
                <a
                  href={safeExternalUrl(order.sourceUrl)!}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="text-xs underline break-all"
                >
                  {safeExternalUrl(order.sourceUrl)}
                </a>
              )}
            </Descriptions.Item>
          </Descriptions>
        </div>

        <div className="admin-card">
          <div className="flex items-center justify-between gap-3"><h2 className="admin-section-title">Payment</h2><div className="flex gap-2">{canEditPaymentMethod && <Button size="small" onClick={() => { setPaymentMethodDraft(String(order.paymentMethodSnapshot ?? paymentMethodText ?? "")); setPaymentMethodOpen(true); }}>Edit method</Button>}{canEditPaymentStatus && <Button size="small" onClick={() => { setModalMode("payment"); setModalOpen(true); }}>Edit status</Button>}</div></div>
          <Descriptions column={1} size="small" bordered>
            <Descriptions.Item label="Method">
              {paymentMethodText}
            </Descriptions.Item>
            <Descriptions.Item label="Amount due on delivery">
              {taka(order.total)}
            </Descriptions.Item>
            <Descriptions.Item label="Collection status">
              <Tag color={PAYMENT_TAG_COLOR[order.paymentStatus] ?? "default"}>
                {PAYMENT_STATUS_LABEL[order.paymentStatus] ??
                  order.paymentStatus}
              </Tag>
            </Descriptions.Item>
          </Descriptions>
          <p className="text-xs text-text-secondary/70 mt-2">
            Cash is collected by the courier on delivery. The status changes
            only when an admin records the collection.
          </p>

          {payments.some((p: any) => p.status !== "UNPAID") && (
            <div className="mt-4">
              <h3 className="mb-2 text-sm font-semibold">Payment records</h3>
              <Table
                size="small"
                rowKey="id"
                pagination={false}
                scroll={{ x: 420 }}
                dataSource={payments.filter((p: any) => p.status !== "UNPAID")}
                columns={[
                  {
                    title: "Date",
                    dataIndex: "createdAt",
                    render: (d: string) =>
                      new Date(d).toLocaleString("en-GB", {
                        timeZone: "Asia/Dhaka",
                        dateStyle: "medium",
                        timeStyle: "short",
                      }),
                  },
                  {
                    title: "Status",
                    dataIndex: "status",
                    render: (st: string) => PAYMENT_STATUS_LABEL[st] ?? st,
                  },
                  {
                    title: "Method",
                    dataIndex: "gateway",
                    render: (g: string) => String(g).toUpperCase(),
                  },
                  {
                    title: "Amount",
                    dataIndex: "amount",
                    align: "right" as const,
                    render: (v: unknown) => taka(v),
                  },
                  {
                    title: "Fee part",
                    dataIndex: "platformFeeAmount",
                    align: "right" as const,
                    render: (v: unknown) =>
                      v === null || v === undefined ? "—" : taka(v),
                  },
                  {
                    title: "Reason",
                    dataIndex: "reason",
                    ellipsis: true,
                    render: (v: string | null) => v ?? "—",
                  },
                ]}
              />
            </div>
          )}
          {!isDeleted &&
            hasPermission("payments.refund") &&
            payments.some(
              (p: any) => p.status === "PAID" || p.status === "PARTIALLY_PAID",
            ) &&
            order.paymentStatus !== "REFUNDED" && (
              <Button
                className="mt-3 print:hidden"
                danger
                onClick={() => setRefundOpen(true)}
              >
                Record refund
              </Button>
            )}
        </div>
      </div>

      <div className="admin-card">
        <div className="flex items-center justify-between">
          <h2 className="admin-section-title">Items</h2>
          {act.edit && (
            <Button
              size="small"
              icon={<EditOutlined />}
              className="print:hidden"
              onClick={() => router.push(orderEditHref(order))}
            >
              Edit order
            </Button>
          )}
        </div>
        <div className="space-y-3">
          {items.map((item: any) => {
            const thumb = item.imageSnapshot || item.product?.thumbnail;
            const pricing = orderItemPricingBreakdown(item);
            return (
              <div
                key={item.id}
                className="flex items-start justify-between gap-4 text-sm border-b border-border-subtle pb-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  {thumb && (
                    <Image
                      src={thumb}
                      height={48}
                      width={48}
                      alt={item.productNameSnapshot || "Product"}
                      className="h-12 w-12 shrink-0 rounded object-cover border border-border-subtle"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="font-medium text-text-secondary">
                      {item.productNameSnapshot?.trim()}
                    </p>
                    {item.skuSnapshot && (
                      <p className="text-xs text-text-muted">
                        SKU: {item.skuSnapshot}
                      </p>
                    )}
                    {pricing ? (
                      <div className="mt-1 space-y-0.5 text-xs text-text-secondary/80">
                        <p>Original price: {taka(pricing.originalPrice)}</p>
                        {pricing.productDiscount > 0 && (
                          <p>Product discount: -{taka(pricing.productDiscount)}</p>
                        )}
                        {pricing.offerDiscount > 0 && (
                          <p>
                            {pricing.offerLabel ?? "Discount"}: -{taka(pricing.offerDiscount)}
                          </p>
                        )}
                        <p className="font-medium text-text-secondary">
                          Final selling price: {taka(pricing.finalPrice)} × {item.quantity}
                        </p>
                      </div>
                    ) : (
                      <p className="text-xs text-text-secondary/70">
                        {taka(item.unitPrice)} × {item.quantity}
                      </p>
                    )}
                  </div>
                </div>
                <span className="font-semibold shrink-0">
                  {taka(item.lineTotal)}
                </span>
              </div>
            );
          })}
        </div>

        <div className="mt-4 pt-4 border-t border-border-subtle space-y-1 text-sm max-w-xs ml-auto">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{taka(order.subtotal)}</span>
          </div>
          {Number(order.discountAmount) > 0 && (
            <div className="flex justify-between text-tertiary">
              <span>
                Discount {order.coupon?.code ? `(${order.coupon.code})` : ""}
              </span>
              <span>-{taka(order.discountAmount)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>Delivery Charge</span>
            <span>{taka(order.deliveryCharge)}</span>
          </div>
          {Number(order.platformFee) > 0 && (
            <div className="flex justify-between">
              <span>{orderFeeLabel(order.feeKind)}</span>
              <span>{taka(order.platformFee)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-base border-t border-border-subtle pt-2">
            <span>Total</span>
            <span>{taka(order.total)}</span>
          </div>
        </div>
      </div>

      <OrderAuditTimeline orderId={id} />

      {canPrint && <PrintHistory orderId={id} />}

      <div className="admin-card flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h2 className="admin-section-title">Invoice</h2>
          {order.invoice ? (
            <p className="text-sm text-text-secondary/70">
              {order.invoice.invoiceNumber} · issued{" "}
              {new Date(order.invoice.createdAt).toLocaleDateString()}
            </p>
          ) : order.status === "PENDING" ? (
            <p className="text-sm text-text-secondary/70">
              No invoice yet — it is issued automatically when the order is
              confirmed.
            </p>
          ) : INVOICE_ISSUE_STATUSES.includes(order.status) ? (
            <p className="text-sm text-badge-flash">
              This order was confirmed before automatic invoicing — you can
              issue its invoice now.
            </p>
          ) : (
            <p className="text-sm text-text-secondary/70">
              No invoice was issued for this order.
            </p>
          )}
        </div>
        {order.invoice
          ? invoiceAccess.canExport && (
              <Button
                icon={<DownloadOutlined />}
                onClick={() =>
                  downloadPdf({
                    id: order.invoice.id,
                    filename: `${order.invoice.invoiceNumber}.pdf`,
                  })
                }
                loading={isDownloading}
              >
                Download PDF
              </Button>
            )
          : !isDeleted &&
            INVOICE_ISSUE_STATUSES.includes(order.status) &&
            invoiceAccess.canManage && (
              <Button
                type="primary"
                loading={isIssuing}
                onClick={() => issueInvoice({ orderId: order.id })}
              >
                Issue invoice
              </Button>
            )}
      </div>
    </div>
  );
}
