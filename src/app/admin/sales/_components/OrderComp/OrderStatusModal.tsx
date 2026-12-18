/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";
import { Alert, Modal, Select, Tag } from "antd";
import { useUpdateOrderStatus, useUpdatePaymentStatus } from "@/hooks/useOrders";
import {
  ALLOWED_NEXT_STATUS,
  PAYMENT_STATUS_LABEL,
  PAYMENT_TAG_COLOR,
  RESTOCKING_STATUSES,
  STATUS_TAG_COLOR,
  STATUS_TO_LABEL,
  getStatusDisplayLabel,
} from "../types/orderStatusMap";

export interface StatusModalOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  status: string;
  paymentStatus: string;
}

// One status/payment editor shared by the list and the detail page. The
// picker only offers transitions the backend will accept from the current
// status (the backend still enforces them — and the per-status permission —
// on every request). Order status and payment status are independent:
// delivering a COD order never marks it paid; the admin records cash
// collection here explicitly.
export default function OrderStatusModal({
  order,
  open,
  onClose,
  mode = "both",
}: {
  order: StatusModalOrder | null;
  open: boolean;
  onClose: () => void;
  // 11EK: the order list offers "Update status" and "Update payment" as two separate actions; the detail page may use both.
  mode?: "both" | "status" | "payment";
}) {
  const { mutate: updateStatus, isPending: statusPending } = useUpdateOrderStatus();
  const { mutate: updatePayment, isPending: paymentPending } = useUpdatePaymentStatus();
  const [status, setStatus] = useState<string>("");
  const [payment, setPayment] = useState<string>("");

  useEffect(() => {
    if (order && open) {
      setStatus(order.status);
      setPayment(order.paymentStatus);
    }
  }, [order, open]);

  if (!order) return null;

  const nextOptions = [order.status, ...(ALLOWED_NEXT_STATUS[order.status] ?? [])];
  const showStatus = mode !== "payment";
  const showPayment = mode !== "status";
  const statusChanged = showStatus && status !== order.status;
  const paymentChanged = showPayment && payment !== order.paymentStatus;
  const busy = statusPending || paymentPending;

  const save = () => {
    if (!statusChanged && !paymentChanged) return onClose();
    // Sequential, not parallel: the payment guard depends on the order status.
    const doPayment = () =>
      paymentChanged
        ? updatePayment({ id: order.id, status: payment }, { onSuccess: onClose })
        : onClose();
    if (statusChanged) {
      updateStatus({ id: order.id, status }, { onSuccess: doPayment });
    } else {
      doPayment();
    }
  };

  return (
    <Modal
      title={<span className="font-bold text-text-secondary">{mode === "status" ? "Update status" : mode === "payment" ? "Update payment" : "Update"} · Order {order.orderNumber}</span>}
      open={open}
      onOk={save}
      onCancel={onClose}
      okText="Save changes"
      okButtonProps={{ disabled: busy || (!statusChanged && !paymentChanged) }}
      confirmLoading={busy}
       mask={{ closable: !busy }}
    >
      <div className="space-y-4 py-2">
        {showStatus && <div>
          <label className="block text-sm font-medium text-text-secondary mb-1">Order status</label>
          <Select
            value={status}
            onChange={setStatus}
            className="w-full"
            options={nextOptions.map((s) => ({
              value: s,
              label: (
                <Tag color={STATUS_TAG_COLOR[STATUS_TO_LABEL[s]]}>
                  {getStatusDisplayLabel(STATUS_TO_LABEL[s] ?? s)}
                  {s === order.status ? " (current)" : ""}
                </Tag>
              ),
            }))}
          />
          {statusChanged && RESTOCKING_STATUSES.includes(status) && (
            <Alert
              className="mt-2"
              type="info"
              showIcon
              title="The ordered quantities will be returned to stock."
            />
          )}
          {statusChanged && RESTOCKING_STATUSES.includes(order.status) && (
            <Alert
              className="mt-2"
              type="warning"
              showIcon
              title="Reopening this order deducts the stock again (fails if stock is no longer available)."
            />
          )}
        </div>}
        {showPayment && <div>
          <label className="block text-sm font-medium text-text-secondary mb-1">
            Cash on Delivery collection
          </label>
          <Select
            value={payment}
            onChange={setPayment}
            className="w-full"
            options={Object.keys(PAYMENT_STATUS_LABEL).map((s) => ({
              value: s,
              label: <Tag color={PAYMENT_TAG_COLOR[s]}>{PAYMENT_STATUS_LABEL[s]}</Tag>,
            }))}
          />
          <p className="text-xs text-text-secondary/70 mt-1">
            Delivering an order does not mark it paid — record the collected cash here.
          </p>
        </div>}
      </div>
    </Modal>
  );
}
