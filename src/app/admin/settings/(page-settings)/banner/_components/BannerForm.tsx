/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useEffect, useState } from "react";
import { Form, Input, Button, Switch, InputNumber } from "antd";
import { useRouter } from "next/navigation";
import { useCreateBanner, useUpdateBanner } from "@/hooks/useBanners";
import ImageUploadField from "@/components/ui/image-uploader/ImageUploadField";

interface Props {
  initialValues?: any;
  isEditMode?: boolean;
  bannerId?: string;
}

// Now a real Cloudinary upload, reusing the same shared /media/upload
// endpoint (and CloudinaryService) that Products/Size-Chart/Basic
// Information use — previously this was a raw "paste a URL" text field.
function BannerImageInput({ value, onChange }: { value?: string; onChange?: (v: string) => void }) {
  return (
    <ImageUploadField
      value={value}
      onChange={(v) => onChange?.(v ?? "")}
      folder="banners"
      spec="heroBanner"
      label="Banner image"
      emptyValue=""
    />
  );
}

export default function BannerForm({
  initialValues,
  isEditMode = false,
  bannerId,
}: Props) {
  const [form] = Form.useForm();
  const router = useRouter();
  const { mutate: createBanner, isPending: isCreating } = useCreateBanner();
  const { mutate: updateBanner, isPending: isUpdating } = useUpdateBanner();

  useEffect(() => {
    if (initialValues) {
      form.setFieldsValue({
        title: initialValues.title,
        image: initialValues.image,
        link: initialValues.link,
        sortOrder: initialValues.sortOrder,
        isActive: initialValues.isActive,
      });
    } else {
      form.setFieldsValue({ isActive: true, sortOrder: 0 });
    }
  }, [initialValues, form]);

  const handleFinish = (values: any) => {
    if (isEditMode && bannerId) {
      updateBanner(
        { id: bannerId, data: values },
        { onSuccess: () => router.push("/admin/settings/banner") },
      );
    } else {
      createBanner(values, {
        onSuccess: () => router.push("/admin/settings/banner"),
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
        <Form.Item label="Banner Title" name="title">
          <Input
            placeholder="e.g. Summer Collection"
            className="py-2 rounded-lg"
          />
        </Form.Item>

        <Form.Item
          label="Banner Image"
          required
          tooltip="Uploaded to Cloudinary; the resulting secure URL is what gets saved."
        >
          <Form.Item
            name="image"
            noStyle
            rules={[
              { required: true, message: "Please upload a banner image!" },
            ]}
          >
            <BannerImageInput />
          </Form.Item>
        </Form.Item>

        <Form.Item label="Link (optional)" name="link">
          <Input
            placeholder="/products?category=summer"
            className="py-2 rounded-lg"
          />
        </Form.Item>

        <Form.Item label="Sort Order" name="sortOrder">
          <InputNumber min={0} className="w-full" />
        </Form.Item>

        <Form.Item
          label="Set as Active Banner"
          name="isActive"
          valuePropName="checked"
        >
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
            {isEditMode ? "Update Banner" : "Save Banner"}
          </Button>
        </div>
      </Form>
    </div>
  );
}
