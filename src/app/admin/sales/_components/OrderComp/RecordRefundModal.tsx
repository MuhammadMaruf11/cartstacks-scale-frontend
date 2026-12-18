"use client";

import { useEffect, useRef } from "react";
import { Alert, Form, Input, InputNumber, Modal } from "antd";
import { useRecordRefund } from "@/hooks/useAccounting";
import { useSiteSetting } from "@/hooks/useSettings";

type Policy = "MANUAL" | "RETAIN_FEE" | "REFUND_FEE";
const POLICY_TEXT: Record<Policy, string> = {
  MANUAL: "You decide how much of this refund is the {fee} (0 keeps the fee).",
  RETAIN_FEE: "The {fee} is kept: refunds are limited to the amount received minus the fee.",
  REFUND_FEE: "The {fee} is returned last, after goods and delivery; it is worked out for you.",
};
const taka = (v: unknown) => `৳${Number(v ?? 0).toLocaleString("en-BD", { minimumFractionDigits: 2 })}`;

interface Props {
  open: boolean;
  onClose: () => void;
  order: { id: string; orderNumber: string; total: number | string; platformFee?: number | string; feeKind?: string; payments?: { gateway: string; status: string; amount: number | string }[] };
}

/**
 * Records that money was RETURNED to the customer. It does not contact any payment
 * provider. The server enforces every rule (cap at money received, platform-fee
 * policy, duplicate protection); this form only collects the facts and shows the
 * server's message if something is refused.
 */
export function RecordRefundModal({ open, onClose, order }: Props) {
  const [form] = Form.useForm<{ amount: number; reason: string; platformFeeAmount?: number }>();
  const refund = useRecordRefund();
  const keyRef = useRef("");
  const { data: setting } = useSiteSetting("platform_fee_refund_policy");
  const raw = (setting as { data?: { value?: { policy?: string } }; value?: { policy?: string } } | undefined);
  const stored = raw?.data?.value?.policy ?? raw?.value?.policy;
  const policy: Policy = stored === "RETAIN_FEE" || stored === "REFUND_FEE" ? stored : "MANUAL";
  const fee = Number(order.platformFee ?? 0);
  // MP11: the order's fee slot holds the COD fee on storefront orders; the refund rules (and the policy setting) are unchanged
  const feeWord = order.feeKind === "COD" ? "COD fee" : "platform fee";
  const gateway = order.payments?.find((p) => p.status === "PAID" || p.status === "PARTIALLY_PAID")?.gateway ?? "cod";

  useEffect(() => {
    if (open) {
      keyRef.current = crypto.randomUUID(); // one key per opened form: a double click records once
      form.resetFields();
    }
  }, [open, form]);

  const submit = async () => {
    const v = await form.validateFields();
    refund.mutate(
      {
        orderId: order.id,
        gateway,
        amount: v.amount,
        reason: v.reason.trim(),
        idempotencyKey: keyRef.current,
        ...(fee > 0 && policy === "MANUAL" ? { platformFeeAmount: v.platformFeeAmount ?? 0 } : {}),
      },
      { onSuccess: onClose },
    );
  };

  return (
    <Modal
      title={`Record refund — ${order.orderNumber}`}
      open={open}
      onCancel={onClose}
      onOk={submit}
      okText="Record refund"
      okButtonProps={{ danger: true }}
      confirmLoading={refund.isPending}
      destroyOnHidden
       mask={{ closable: false }}
    >
      <Alert
        className="mb-3"
        type="warning"
        showIcon
        title="This records that money was returned to the customer. It does not send money or contact a payment provider."
      />
      <p className="mb-3 text-sm">
        Order total {taka(order.total)}
        {fee > 0 && <> · {feeWord} {taka(fee)}. {POLICY_TEXT[policy].replace("{fee}", feeWord)}</>}
      </p>
      <Form form={form} layout="vertical" requiredMark="optional">
        <Form.Item name="amount" label="Refund amount (৳)" rules={[{ required: true, message: "Enter the amount returned" }, { type: "number", min: 0.01, message: "Must be greater than 0" }]} extra="Cannot exceed the money actually received, counting earlier refunds.">
          <InputNumber className="w-full" min={0.01} precision={2} />
        </Form.Item>
        {fee > 0 && policy === "MANUAL" && (
          <Form.Item name="platformFeeAmount" label={`…of which ${feeWord} (৳)`} rules={[{ required: true, message: "Enter 0 to keep the fee, or the part being refunded" }, { type: "number", min: 0, max: fee }]} extra="Required for this order. 0 = the fee is kept.">
            <InputNumber className="w-full" min={0} max={fee} precision={2} />
          </Form.Item>
        )}
        <Form.Item name="reason" label="Reason" rules={[{ required: true, whitespace: true, message: "A reason is required" }]}>
          <Input.TextArea rows={2} maxLength={500} showCount />
        </Form.Item>
      </Form>
    </Modal>
  );
}
