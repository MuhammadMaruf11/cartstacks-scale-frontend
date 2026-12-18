/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Form, Input, Select, Button, InputNumber, DatePicker, Switch } from "antd";
import dayjs from "dayjs";
import ProductPickerField from "@/components/admin/ProductPickerField";

interface Props {
  initialValues: any;
  onFinish: (values: any) => void;
  isSaving?: boolean;
}

export default function FlashSaleForm({ initialValues, onFinish, isSaving }: Props) {
  const [form] = Form.useForm();

  const formValues = {
    title: initialValues?.title,
    discountType: initialValues?.discountType ?? "PERCENTAGE",
    discountValue: initialValues?.discountValue ? Number(initialValues.discountValue) : undefined,
    isActive: initialValues?.isActive ?? true,
    dateRange:
      initialValues?.startsAt && initialValues?.endsAt
        ? [dayjs(initialValues.startsAt), dayjs(initialValues.endsAt)]
        : undefined,
    productIds: initialValues?.products?.map((p: any) => p.id) ?? [],
  };

  const handleFinish = (values: any) => {
    onFinish({
      title: values.title,
      discountType: values.discountType,
      discountValue: values.discountValue,
      isActive: values.isActive,
      startsAt: values.dateRange?.[0]?.toISOString(),
      endsAt: values.dateRange?.[1]?.toISOString(),
      productIds: values.productIds ?? [],
    });
  };

  return (
    <div className="admin-card">
      <Form form={form} layout="vertical" initialValues={formValues} onFinish={handleFinish} className="space-y-6">
        <Form.Item
          name="title"
          label="Campaign Title"
          rules={[{ required: true, message: "Please enter campaign title" }]}
        >
          <Input placeholder="e.g. Eid Mega Flash Sale" className="py-2 rounded-lg" />
        </Form.Item>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Form.Item
            name="discountType"
            label="Discount Type"
            rules={[{ required: true, message: "Select discount type" }]}
          >
            <Select
              className="h-10"
              options={[
                { value: "PERCENTAGE", label: "Percentage (%)" },
                { value: "FLAT", label: "Fixed Amount (BDT)" },
              ]}
            />
          </Form.Item>

          <Form.Item
            name="discountValue"
            label="Discount Value"
            dependencies={["discountType"]}
            rules={[
              { required: true, message: "Enter discount value" },
              ({ getFieldValue }) => ({
                // Inline hint only: the server re-checks against each product's real price.
                validator(_, v) {
                  if (v === undefined || v === null) return Promise.resolve();
                  if (v <= 0) return Promise.reject(new Error("Must be greater than 0"));
                  if (getFieldValue("discountType") === "PERCENTAGE" && v >= 100) {
                    return Promise.reject(new Error("A percentage must be less than 100"));
                  }
                  return Promise.resolve();
                },
              }),
            ]}
          >
            <InputNumber placeholder="10" min={0} className="w-full py-1.5 rounded-lg" />
          </Form.Item>
        </div>

        <Form.Item
          name="dateRange"
          label="Campaign Period"
          rules={[{ required: true, message: "Please select the campaign start and end date/time" }]}
        >
          <DatePicker.RangePicker showTime className="w-full py-2 rounded-lg" />
        </Form.Item>

        <Form.Item name="isActive" label="Active" valuePropName="checked">
          <Switch />
        </Form.Item>

        <Form.Item
          name="productIds"
          label="Participating Products"
          tooltip="Which products this sale's discount applies to."
        >
          <ProductPickerField ordered />
        </Form.Item>

        <div className="flex justify-end pt-4 border-t border-border-subtle">
          <Button
            type="primary"
            htmlType="submit"
            loading={isSaving}
            className="bg-primary hover:bg-primary/90 px-8 h-10 rounded-lg font-semibold"
          >
            Save Flash Sale
          </Button>
        </div>
      </Form>
    </div>
  );
}
