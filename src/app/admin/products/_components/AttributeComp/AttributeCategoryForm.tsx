/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect } from "react";
import { Button, Form, Input, Switch } from "antd";
import { useRouter } from "next/navigation";
import {
  useAttributeCategory,
  useCreateAttributeCategory,
  useUpdateAttributeCategory,
} from "@/hooks/useAttributes";

const AttributeCategoryForm = ({ id }: { id?: string }) => {
  const [form] = Form.useForm();
  const router = useRouter();

  const { data: categoryRes, isLoading } = useAttributeCategory(id ?? "", { enabled: !!id });
  const { mutate: createCategory, isPending: isCreating } = useCreateAttributeCategory();
  const { mutate: updateCategory, isPending: isUpdating } = useUpdateAttributeCategory();

  const category = categoryRes?.data ?? categoryRes;

  useEffect(() => {
    if (category) {
      form.setFieldsValue({ name: category.name, description: category.description ?? undefined, isActive: category.isActive });
    } else if (!id) {
      form.setFieldsValue({ isActive: true });
    }
  }, [category, id, form]);

  const onFinish = (values: any) => {
    if (id) {
      updateCategory({ id, data: values }, { onSuccess: () => router.push("/admin/products/attribute-categories") });
    } else {
      createCategory(values, { onSuccess: () => router.push("/admin/products/attribute-categories") });
    }
  };

  return (
    <div className="admin-card">
      <h2 className="admin-form-title">
        {id ? "Edit Attribute Group" : "Create New Attribute Group"}
      </h2>

      <Form form={form} layout="vertical" onFinish={onFinish} initialValues={{ isActive: true }}>
        <div className="grid grid-cols-1 gap-6">
          <Form.Item
            name="name"
            label="Group name"
            rules={[{ required: true, message: "Please enter category name" }]}
          >
            <Input placeholder="e.g. Apparel, Electronics" maxLength={120} />
          </Form.Item>

          <Form.Item name="description" label="Description">
            <Input.TextArea rows={2} maxLength={500} placeholder="Optional" />
          </Form.Item>

          <Form.Item name="isActive" label="Active" valuePropName="checked">
            <Switch />
          </Form.Item>
        </div>

        <div className="flex gap-3 pt-4">
          <Button
            type="primary"
            htmlType="submit"
            loading={isCreating || isUpdating || isLoading}
            className="bg-primary hover:bg-primary/90"
          >
            {id ? "Update Group" : "Create Group"}
          </Button>
          <Button onClick={() => router.back()}>Cancel</Button>
        </div>
      </Form>
    </div>
  );
};

export default AttributeCategoryForm;
