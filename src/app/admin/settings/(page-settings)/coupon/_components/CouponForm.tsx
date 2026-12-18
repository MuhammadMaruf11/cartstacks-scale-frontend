/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useEffect } from "react";
import { Form, Input, Button, Select, Switch, InputNumber, DatePicker, Alert } from "antd";
import { useRouter } from "next/navigation";
import dayjs from "dayjs";
import { useCreateCoupon, useUpdateCoupon } from "@/hooks/useCoupons";

interface Props {
  initialValues?: any;
  isEditMode?: boolean;
  couponId?: string;
}

export default function CouponForm({ initialValues, isEditMode = false, couponId }: Props) {
  const [form] = Form.useForm();
  const router = useRouter();
  const { mutate: createCoupon, isPending: isCreating } = useCreateCoupon();
  const { mutate: updateCoupon, isPending: isUpdating } = useUpdateCoupon();
  // System-generated customer coupon: code and discount are protected (the API enforces this too).
  const isGenerated = !!initialValues?.isGenerated;

  useEffect(() => {
    if (initialValues) {
      form.setFieldsValue({
        code: initialValues.code,
        discountType: initialValues.discountType,
        discountValue: Number(initialValues.discountValue),
        minOrderValue: initialValues.minOrderValue ? Number(initialValues.minOrderValue) : undefined,
        dateRange: [
          initialValues.startsAt ? dayjs(initialValues.startsAt) : null,
          initialValues.expiresAt ? dayjs(initialValues.expiresAt) : null,
        ],
        maxUses: initialValues.maxUses,
        status: initialValues.isActive,
      });
    } else {
      form.setFieldsValue({
        status: true,
        discountType: "PERCENTAGE",
      });
    }
  }, [initialValues, form]);

  const handleFinish = (values: any) => {
    // Note: the schema doesn't have a per-coupon "eligible product" filter,
    // so that concept isn't sent to the backend — coupons apply order-wide.
    const payload = {
      code: String(values.code ?? "").toUpperCase(),
      discountType: values.discountType,
      discountValue: values.discountValue,
      minOrderValue: values.minOrderValue,
      startsAt: values.dateRange?.[0]?.toISOString(),
      expiresAt: values.dateRange?.[1]?.toISOString(),
      maxUses: values.maxUses,
      isActive: values.status,
    };

    if (isEditMode && couponId) {
      updateCoupon(
        { id: couponId, data: payload },
        { onSuccess: () => router.push("/admin/settings/coupon") },
      );
    } else {
      createCoupon(payload, { onSuccess: () => router.push("/admin/settings/coupon") });
    }
  };

  return (
    <div className="admin-card mx-auto">
      {isGenerated && (
        <Alert
          type="info"
          showIcon
          className="mb-4"
          title="System-generated customer coupon"
          description="Its code and discount are protected. You can change the validity, usage limit, minimum order or disable it. The customer's one-coupon rule is not affected by edits."
        />
      )}

      <Form form={form} layout="vertical" onFinish={handleFinish} className="space-y-4">
        <Form.Item
          label="Coupon Code"
          name="code"
          rules={[{ required: true, message: "Please enter coupon code!" }]}
        >
          <Input placeholder="e.g. WELCOME10" disabled={isGenerated} className="py-2 rounded-lg uppercase" />
        </Form.Item>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Form.Item
            label="Discount Type"
            name="discountType"
            rules={[{ required: true, message: "Please select discount type!" }]}
          >
            <Select
              disabled={isGenerated}
              className="h-10"
              options={[
                { value: "PERCENTAGE", label: "Percentage (%)" },
                { value: "FLAT", label: "Fixed Amount (৳)" },
              ]}
            />
          </Form.Item>

          <Form.Item
            label="Discount Value"
            name="discountValue"
            rules={[{ required: true, message: "Please enter discount value!" }]}
          >
            <InputNumber min={1} disabled={isGenerated} className="w-full py-1 rounded-lg" placeholder="e.g. 10 or 100" />
          </Form.Item>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Form.Item label="Minimum Order Value (৳)" name="minOrderValue">
            <InputNumber min={0} className="w-full py-1 rounded-lg" placeholder="e.g. 500" />
          </Form.Item>

          <Form.Item label="Max Use Limit" name="maxUses">
            <InputNumber min={1} className="w-full py-1 rounded-lg" placeholder="Leave empty for unlimited" />
          </Form.Item>
        </div>

        <Form.Item
          label="Validity Period (Start Date & Expired Date)"
          name="dateRange"
          rules={isGenerated ? [] : [{ required: true, message: "Please select validity date range!" }]}
        >
          <DatePicker.RangePicker allowEmpty={isGenerated ? [true, true] : undefined} className="w-full py-2 rounded-lg" format="YYYY-MM-DD" />
        </Form.Item>

        <Form.Item label="Status (Active)" name="status" valuePropName="checked" className="pt-2">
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
            {isEditMode ? "Update Coupon" : "Save Coupon"}
          </Button>
        </div>
      </Form>
    </div>
  );
}
