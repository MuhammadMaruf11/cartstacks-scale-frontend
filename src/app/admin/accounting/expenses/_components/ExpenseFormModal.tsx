"use client";

import { useEffect, useRef } from "react";
import { DatePicker, Form, Input, InputNumber, Modal, Select } from "antd";
import dayjs from "dayjs";
import { useCreateExpense, useUpdateExpense } from "@/hooks/useAccounting";
import type { AccountingMeta, Expense } from "@/services/accountingService";
import { CATEGORY_LABEL } from "../../_components/format";

interface Values {
  amount: number;
  expenseDate: dayjs.Dayjs;
  category: string;
  method: string;
  description: string;
  reference?: string;
  reason?: string;
}

/**
 * Create / edit. An edit must say WHY (kept in the audit log) and carries the
 * version the admin was looking at, so a stale form cannot overwrite someone
 * else's change. A fresh idempotency key per opened form makes a double click
 * record the expense once.
 */
export function ExpenseFormModal({
  open,
  expense,
  meta,
  onClose,
}: {
  open: boolean;
  expense: Expense | null;
  meta?: AccountingMeta;
  onClose: () => void;
}) {
  const [form] = Form.useForm<Values>();
  const create = useCreateExpense();
  const update = useUpdateExpense();
  const keyRef = useRef<string>("");
  const editing = Boolean(expense);

  useEffect(() => {
    if (!open) return;
    keyRef.current = crypto.randomUUID();
    form.resetFields();
    if (expense) {
      form.setFieldsValue({
        amount: Number(expense.amount),
        expenseDate: dayjs(String(expense.expenseDate).slice(0, 10)),
        category: expense.category,
        method: expense.method,
        description: expense.description,
        reference: expense.reference ?? undefined,
      });
    }
  }, [open, expense, form]);

  const submit = async () => {
    const v = await form.validateFields();
    const body = {
      amount: v.amount,
      expenseDate: v.expenseDate.format("YYYY-MM-DD"),
      category: v.category,
      method: v.method,
      description: v.description.trim(),
      reference: v.reference?.trim() || undefined,
    };
    if (expense) {
      update.mutate(
        {
          id: expense.id,
          expectedVersion: expense.version,
          reason: (v.reason ?? "").trim(),
          ...body,
        },
        { onSuccess: onClose },
      );
    } else {
      create.mutate(
        { ...body, idempotencyKey: keyRef.current },
        { onSuccess: onClose },
      );
    }
  };

  return (
    <Modal
      title={editing ? "Edit expense" : "Add expense"}
      open={open}
      onCancel={onClose}
      onOk={submit}
      okText={editing ? "Save changes" : "Record expense"}
      confirmLoading={create.isPending || update.isPending}
      destroyOnHidden
      // maskClosable={false}
      mask={{ closable: false }}
    >
      <Form
        form={form}
        layout="vertical"
        className="mt-4"
        requiredMark="optional"
      >
        <Form.Item
          name="amount"
          label="Amount (৳)"
          rules={[
            { required: true, message: "Enter an amount" },
            { type: "number", min: 0.01, message: "Must be greater than 0" },
          ]}
        >
          <InputNumber
            className="w-full"
            min={0.01}
            max={100000000}
            precision={2}
          />
        </Form.Item>
        <Form.Item
          name="expenseDate"
          label="Date"
          rules={[{ required: true, message: "Pick the date" }]}
        >
          <DatePicker
            className="w-full"
            disabledDate={(d) => d.isAfter(dayjs(), "day")}
            format="YYYY-MM-DD"
          />
        </Form.Item>
        <Form.Item
          name="category"
          label="Category"
          rules={[{ required: true, message: "Choose a category" }]}
        >
          <Select
            options={(meta?.expenseCategories ?? []).map((c) => ({
              value: c,
              label: CATEGORY_LABEL(c),
            }))}
          />
        </Form.Item>
        <Form.Item
          name="method"
          label="Paid with"
          rules={[{ required: true, message: "Choose a payment method" }]}
        >
          <Select
            options={(meta?.expenseMethods ?? []).map((m) => ({
              value: m,
              label: m,
            }))}
          />
        </Form.Item>
        <Form.Item
          name="description"
          label="Description"
          rules={[
            {
              required: true,
              whitespace: true,
              message: "Describe the expense",
            },
            { max: 500 },
          ]}
        >
          <Input.TextArea rows={2} maxLength={500} showCount />
        </Form.Item>
        <Form.Item
          name="reference"
          label="Reference (invoice / receipt no.)"
          rules={[{ max: 100 }]}
        >
          <Input maxLength={100} />
        </Form.Item>
        {editing && (
          <Form.Item
            name="reason"
            label="Reason for the change"
            rules={[
              {
                required: true,
                whitespace: true,
                message: "Say why you are changing this entry",
              },
            ]}
            extra="Kept in the audit history."
          >
            <Input.TextArea rows={2} maxLength={500} />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
}
