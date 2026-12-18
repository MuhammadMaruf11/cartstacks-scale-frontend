/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Form, Input, Button } from "antd";
import RichTextEditor from "@/app/admin/_components/common/RichTextEditor";
import { useRouter } from "next/navigation";
import { useCreatePolicy, useUpdatePolicy } from "@/hooks/usePolicies";

interface PolicyFormProps {
  initialValues?: any;
  isEditing?: boolean;
  policyId?: string;
}

// Note: the schema only stores `type` (a unique key, e.g. "terms",
// "privacy") and `content` for a policy — no separate title/slug fields, so
// "Page Title" below doubles as that key.
export default function PolicyForm({ initialValues, isEditing = false, policyId }: PolicyFormProps) {
  const [form] = Form.useForm();
  const router = useRouter();
  const { mutate: createPolicy, isPending: isCreating } = useCreatePolicy();
  const { mutate: updatePolicy, isPending: isUpdating } = useUpdatePolicy();

  const handleSave = (values: any) => {
    const payload = { type: values.type, content: values.content };

    if (isEditing && policyId) {
      updatePolicy({ id: policyId, data: payload }, { onSuccess: () => router.push("/admin/settings/policy-setup") });
    } else {
      createPolicy(payload, { onSuccess: () => router.push("/admin/settings/policy-setup") });
    }
  };

  return (
    <div className="admin-card mx-auto">

      <Form
        form={form}
        layout="vertical"
        initialValues={{ type: initialValues?.type, content: initialValues?.content }}
        onFinish={handleSave}
        className="space-y-4"
      >
        <Form.Item
          name="type"
          label="Policy Key (e.g. terms, privacy, refund)"
          rules={[{ required: true, message: "Please enter a policy key" }]}
          extra={
            <span className="text-xs text-text-muted">
              The &quot;Shipping &amp; Returns Policy&quot; tab on product pages shows the policy with the key{" "}
              <code className="font-mono">shipping-returns</code>. Without it, it shows the <code className="font-mono">shipping</code> and/or{" "}
              <code className="font-mono">refund</code> policies instead.
            </span>
          }
        >
          <Input placeholder="e.g. terms" className="py-2 rounded-lg font-mono" disabled={isEditing} />
        </Form.Item>

        <Form.Item
          name="content"
          label={<span className="font-semibold text-text-secondary">Policy Content (Rich Text)</span>}
          rules={[{ required: true, message: "Content is required" }]}
        >
          <RichTextEditor placeholder="Write your policy details here..." height={350} />
        </Form.Item>

        <div className="flex justify-end gap-3 pt-4 border-t border-border-subtle">
          <Button onClick={() => router.back()}>Cancel</Button>
          <Button
            type="primary"
            htmlType="submit"
            loading={isCreating || isUpdating}
            className="bg-primary hover:bg-primary/90"
          >
            {isEditing ? "Update Policy" : "Save Policy"}
          </Button>
        </div>
      </Form>
    </div>
  );
}
