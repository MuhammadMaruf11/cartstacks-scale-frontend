/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect } from "react";
import { Form, Input, Button, InputNumber, Switch } from "antd";
import { useRouter } from "next/navigation";
import { useCreateQuery, useUpdateQuery } from "@/hooks/useQueriesAdmin";

interface Props {
  initialValues?: any;
  isEditMode?: boolean;
  queryId?: string;
}

export default function QueriesSetupForm({ initialValues, isEditMode = false, queryId }: Props) {
  const [form] = Form.useForm();
  const router = useRouter();
  const { mutate: createQuery, isPending: isCreating } = useCreateQuery();
  const { mutate: updateQuery, isPending: isUpdating } = useUpdateQuery();

  useEffect(() => {
    if (initialValues) {
      form.setFieldsValue(initialValues);
    } else {
      form.setFieldsValue({ isActive: true, sortOrder: 0 });
    }
  }, [initialValues, form]);

  const handleFinish = (values: any) => {
    if (isEditMode && queryId) {
      updateQuery({ id: queryId, data: values }, { onSuccess: () => router.push("/admin/settings/queries-setup") });
    } else {
      createQuery(values, { onSuccess: () => router.push("/admin/settings/queries-setup") });
    }
  };

  return (
    <div className="admin-card mx-auto">

      <Form form={form} layout="vertical" onFinish={handleFinish} className="space-y-4">
        <Form.Item label="Question" name="question" rules={[{ required: true, message: "Please enter a question" }]}>
          <Input placeholder="e.g. How long does delivery take?" className="py-2 rounded-lg" />
        </Form.Item>

        <Form.Item label="Answer" name="answer" rules={[{ required: true, message: "Please enter an answer" }]}>
          <Input.TextArea rows={4} placeholder="Answer..." />
        </Form.Item>

        <div className="grid grid-cols-2 gap-4">
          <Form.Item label="Sort Order" name="sortOrder">
            <InputNumber min={0} className="w-full" />
          </Form.Item>
          <Form.Item label="Active" name="isActive" valuePropName="checked">
            <Switch />
          </Form.Item>
        </div>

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
