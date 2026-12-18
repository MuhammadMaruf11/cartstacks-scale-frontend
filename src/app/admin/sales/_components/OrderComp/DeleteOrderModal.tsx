"use client";

import { useEffect, useState } from "react";
import { Alert, Input, Modal } from "antd";
import { useDeleteOrder } from "@/hooks/useOrders";
import { DELETE_REASON_MAX } from "@/lib/orderDelete";

interface DeleteOrderModalProps {
  order: { id: string; orderNumber: string } | null;
  open: boolean;
  onClose: () => void;
  /** Runs after the server confirmed the delete (the order lists are already refreshed by the hook). */
  onDeleted?: () => void;
}

// Confirmation for deleting a CANCELLED order. Callers only open it for an eligible order (see canDeleteOrder); the
// server re-checks everything. The reason is optional and is recorded with the soft delete. Stock is never touched:
// a cancelled order was already restocked, and the delete keeps its items, payments, history and stock ledger.
export default function DeleteOrderModal({ order, open, onClose, onDeleted }: DeleteOrderModalProps) {
  const [reason, setReason] = useState("");
  const del = useDeleteOrder();

  // A fresh, empty reason every time the dialog is opened (also when reopened for a different order).
  useEffect(() => {
    if (open) setReason("");
  }, [open, order?.id]);

  const close = () => {
    if (!del.isPending) onClose();
  };

  const confirm = () => {
    if (!order || del.isPending) return;
    del.mutate(
      { id: order.id, reason },
      {
        onSuccess: () => {
          onClose();
          onDeleted?.();
        },
        // On failure the hook shows the server's message; the dialog stays open so nothing typed is lost.
      },
    );
  };

  return (
    <Modal
      open={open}
      title={`Delete order ${order?.orderNumber ?? ""}?`}
      okText="Delete order"
      okButtonProps={{ danger: true }}
      confirmLoading={del.isPending}
      cancelButtonProps={{ disabled: del.isPending }}
      onOk={confirm}
      onCancel={close}
      mask={{ closable: false }}
      keyboard={!del.isPending}
      closable={!del.isPending}
      destroyOnHidden
    >
      <Alert
        type="warning"
        showIcon
        className="mb-3"
        title="Only a cancelled order can be deleted."
        description="The order moves to Deleted Orders. Its items, payments, history and stock records are kept, and stock is not changed. Someone with the restore permission can bring it back."
      />
      <label htmlFor="delete-order-reason" className="mb-1 block text-sm font-medium">
        Reason <span className="font-normal text-text-muted">(optional)</span>
      </label>
      <Input.TextArea
        id="delete-order-reason"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={DELETE_REASON_MAX}
        showCount
        autoSize={{ minRows: 2, maxRows: 5 }}
        placeholder="e.g. duplicate order"
        disabled={del.isPending}
      />
    </Modal>
  );
}
