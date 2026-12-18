/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useEffect } from "react";
import { Form, Input, Button, Switch, Select } from "antd";
import { useRouter } from "next/navigation";
import { useCategories } from "@/hooks/useCategories"; 
import {
  useCreateCategoryBanner,
  useUpdateCategoryBanner,
} from "@/hooks/useCategoryBanners";

interface Props {
  initialValues?: any;
  isEditMode?: boolean;
  bannerId?: string;
}

export default function CategoryBannerForm({
  initialValues,
  isEditMode = false,
  bannerId,
}: Props) {
  const [form] = Form.useForm();
  const router = useRouter();
  const { mutate: createBanner, isPending: isCreating } =
    useCreateCategoryBanner();
  const { mutate: updateBanner, isPending: isUpdating } =
    useUpdateCategoryBanner();

  // সরাসরি আপনার তৈরি করা useCategories হুক ব্যবহার করা হয়েছে যা নিরাপদ ও স্ট্যান্ডার্ড
  const { data: categoriesRes } = useCategories({ limit: 100 });
  const categories = Array.isArray(categoriesRes)
    ? categoriesRes
    : (categoriesRes?.data?.data ?? categoriesRes?.data ?? []);

  useEffect(() => {
    if (initialValues) {
      form.setFieldsValue({
        categoryId: initialValues.categoryId,
        image: initialValues.image,
        isActive: initialValues.isActive,
      });
    } else {
      form.setFieldsValue({ isActive: true });
    }
  }, [initialValues, form]);

  const handleFinish = (values: any) => {
    if (isEditMode && bannerId) {
      updateBanner(
        { id: bannerId, data: values },
        { onSuccess: () => router.push("/admin/settings/category-banner") },
      );
    } else {
      createBanner(values, {
        onSuccess: () => router.push("/admin/settings/category-banner"),
      });
    }
  };

  return (
    <div className="admin-card mx-auto">

      <Form
        form={form}
        layout="vertical"
        onFinish={handleFinish}
        className="space-y-4"
      >
        <Form.Item
          label="Category"
          name="categoryId"
          rules={[{ required: true, message: "Please select a category!" }]}
        >
          <Select
            placeholder="Select category"
            showSearch={{ optionFilterProp: "label" }}
            options={categories.map((c: any) => ({
              value: c.id,
              label: c.name,
            }))}
          />
        </Form.Item>

        <Form.Item
          label="Image URL"
          name="image"
          rules={[{ required: true, message: "Please provide an image URL!" }]}
        >
          <Input placeholder="https://..." className="py-2 rounded-lg" />
        </Form.Item>

        <Form.Item label="Active" name="isActive" valuePropName="checked">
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
