"use client";

import { useEffect } from "react";
import { Form, Input, Modal } from "antd";
import { useVoidExpense } from "@/hooks/useAccounting";
import type { Expense } from "@/services/accountingService";
import { bdt } from "../../_components/format";

/** Voiding keeps the row (with who/why) and removes it from totals. It cannot be undone. */
export function VoidExpenseModal({ expense, onClose }: { expense: Expense | null; onClose: () => void }) {
  const [form] = Form.useForm<{ reason: string }>();
  const voidExpense = useVoidExpense();
  useEffect(() => {
    if (expense) form.resetFields();
  }, [expense, form]);

  return (
    <Modal
      title="Void expense"
      open={Boolean(expense)}
      onCancel={onClose}
      okText="Void expense"
      okButtonProps={{ danger: true }}
      confirmLoading={voidExpense.isPending}
      destroyOnHidden
      onOk={async () => {
        const { reason } = await form.validateFields();
        if (expense) voidExpense.mutate({ id: expense.id, reason: reason.trim() }, { onSuccess: onClose });
      }}
    >
      {expense && (
        <p className="mb-3 text-sm">
          {bdt(expense.amount)} · {expense.description}. The entry stays in the history but no longer counts in any total. This cannot be undone.
        </p>
      )}
      <Form form={form} layout="vertical">
        <Form.Item name="reason" label="Reason" rules={[{ required: true, whitespace: true, message: "A reason is required" }]}>
          <Input.TextArea rows={2} maxLength={500} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
