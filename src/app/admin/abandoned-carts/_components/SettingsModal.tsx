"use client";

import { useEffect } from "react";
import { Form, InputNumber, Modal, Switch } from "antd";
import { useAbandonedSettings, useSaveAbandonedSettings } from "@/hooks/useAbandonedCarts";

// Limits mirror the server (abandoned-cart.settings.ts); the server validates again and rejects anything outside them.
const FIELDS = [
  { name: "inactivityMinutes", label: "Inactivity before a cart counts as abandoned (minutes)", min: 15, max: 10080 },
  { name: "firstEmailDelayMinutes", label: "Delay before the first e-mail (minutes)", min: 0, max: 10080 },
  { name: "maxEmails", label: "Maximum e-mails per cart", min: 1, max: 5 },
  { name: "followUpIntervalMinutes", label: "Interval between follow-up e-mails (minutes)", min: 60, max: 20160 },
  { name: "tokenExpiryDays", label: "Recovery link expiry (days)", min: 1, max: 30 },
] as const;

export default function SettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [form] = Form.useForm();
  const q = useAbandonedSettings(open);
  const save = useSaveAbandonedSettings();
  useEffect(() => { if (open && q.data) form.setFieldsValue(q.data); }, [open, q.data, form]);

  return (
    <Modal open={open} title="Abandoned-cart recovery settings" onCancel={onClose} okText="Save" confirmLoading={save.isPending}
      onOk={async () => { const v = await form.validateFields(); save.mutate(v, { onSuccess: onClose }); }}>
      <Form form={form} layout="vertical" disabled={q.isLoading}>
        <Form.Item name="enabled" label="Enable abandoned-cart recovery" valuePropName="checked"><Switch /></Form.Item>
        {FIELDS.map((f) => (
          <Form.Item key={f.name} name={f.name} label={f.label} rules={[{ required: true, type: "integer", min: f.min, max: f.max, message: `Whole number between ${f.min} and ${f.max}` }]}>
            <InputNumber min={f.min} max={f.max} precision={0} className="w-full" />
          </Form.Item>
        ))}
        <p className="text-xs text-text-muted">Only opted-in, signed-in customers are e-mailed, and every e-mail carries the unsubscribe link. Changes apply to carts from the next scheduler run.</p>
      </Form>
    </Modal>
  );
}
