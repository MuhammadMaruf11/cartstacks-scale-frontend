"use client";

import { useEffect } from "react";
import { Form, InputNumber, Modal, Switch } from "antd";
import { useIncompleteSettings, useSaveIncompleteSettings } from "@/hooks/useIncompleteCheckouts";

// Limits mirror the server (incomplete-checkout.settings.ts); the server validates again and rejects anything outside them.
const FIELDS = [
  { name: "inactivityMinutes", label: "Inactivity before a checkout is eligible (minutes)", min: 15, max: 1440 },
  { name: "firstEmailDelayMinutes", label: "Delay before the first e-mail (minutes)", min: 0, max: 1440 },
  { name: "maxEmails", label: "Maximum e-mails per checkout", min: 1, max: 3 },
  { name: "cooldownMinutes", label: "Cooldown between e-mails (minutes)", min: 60, max: 20160 },
  { name: "attemptExpiryHours", label: "Checkout lifetime before it expires (hours)", min: 1, max: 720 },
  { name: "tokenExpiryDays", label: "Recovery link expiry (days)", min: 1, max: 14 },
] as const;

export default function SettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [form] = Form.useForm();
  const q = useIncompleteSettings(open);
  const save = useSaveIncompleteSettings();
  useEffect(() => { if (open && q.data) form.setFieldsValue(q.data); }, [open, q.data, form]);

  return (
    <Modal open={open} title="Incomplete-checkout recovery settings" onCancel={onClose} okText="Save" confirmLoading={save.isPending}
      onOk={async () => { const v = await form.validateFields(); save.mutate(v, { onSuccess: onClose }); }}>
      <Form form={form} layout="vertical" disabled={q.isLoading}>
        <Form.Item name="enabled" label="Enable incomplete-checkout recovery" valuePropName="checked"><Switch /></Form.Item>
        {FIELDS.map((f) => (
          <Form.Item key={f.name} name={f.name} label={f.label} rules={[{ required: true, type: "integer", min: f.min, max: f.max, message: `Whole number between ${f.min} and ${f.max}` }]}>
            <InputNumber min={f.min} max={f.max} precision={0} className="w-full" />
          </Form.Item>
        ))}
        <p className="text-xs text-text-muted">The lifetime must be longer than the inactivity threshold plus the first e-mail delay. Only customers with marketing consent are e-mailed, every e-mail carries the unsubscribe link, and nothing is e-mailed while checkout is progressing.</p>
      </Form>
    </Modal>
  );
}
