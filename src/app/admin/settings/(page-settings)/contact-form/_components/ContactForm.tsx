/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect } from "react";
import { Form, Input, Button, Select, Switch, InputNumber } from "antd";
import { useRouter } from "next/navigation";
import { useCreateContactFormField, useUpdateContactFormField } from "@/hooks/useContactAdmin";

interface Props {
  initialValues?: any;
  isEditMode?: boolean;
  fieldId?: string;
}

export default function ContactForm({ initialValues, isEditMode = false, fieldId }: Props) {
  const [form] = Form.useForm();
  const router = useRouter();
  const { mutate: createField, isPending: isCreating } = useCreateContactFormField();
  const { mutate: updateField, isPending: isUpdating } = useUpdateContactFormField();

  useEffect(() => {
    if (initialValues) {
      form.setFieldsValue(initialValues);
    } else {
      form.setFieldsValue({ type: "text", required: false, sortOrder: 0 });
    }
  }, [initialValues, form]);

  const handleFinish = (values: any) => {
    if (isEditMode && fieldId) {
      updateField({ id: fieldId, data: values }, { onSuccess: () => router.push("/admin/settings/contact-form") });
    } else {
      createField(values, { onSuccess: () => router.push("/admin/settings/contact-form") });
    }
  };

  return (
    <div className="admin-card mx-auto">

      <Form form={form} layout="vertical" onFinish={handleFinish} className="space-y-4">
        <Form.Item label="Field Label" name="label" rules={[{ required: true, message: "Please enter a label" }]}>
          <Input placeholder="e.g. Full Name" className="py-2 rounded-lg" />
        </Form.Item>

        <Form.Item
          label="Field Key"
          name="fieldKey"
          rules={[{ required: true, message: "Please enter a unique field key" }]}
        >
          <Input placeholder="e.g. name" className="py-2 rounded-lg font-mono" disabled={isEditMode} />
        </Form.Item>

        <div className="grid grid-cols-2 gap-4">
          <Form.Item label="Field Type" name="type">
            <Select
              options={[
                { value: "text", label: "Text" },
                { value: "email", label: "Email" },
                { value: "tel", label: "Phone" },
                { value: "textarea", label: "Textarea" },
                { value: "select", label: "Dropdown" },
              ]}
            />
          </Form.Item>
          <Form.Item label="Sort Order" name="sortOrder">
            <InputNumber min={0} className="w-full" />
          </Form.Item>
        </div>

        <Form.Item label="Required" name="required" valuePropName="checked">
          <Switch />
        </Form.Item>

        <div className="flex justify-end gap-3 pt-4 border-t border-border-subtle">
          <Button onClick={() => router.back()}>Cancel</Button>
          <Button
            type="primary"
            htmlType="submit"
            loading={isCreating || isUpdating}
            className="bg-primary hover:bg-primary/90"
          >
            {isEditMode ? "Update" : "Save"}
          </Button>
        </div>
      </Form>
    </div>
  );
}
