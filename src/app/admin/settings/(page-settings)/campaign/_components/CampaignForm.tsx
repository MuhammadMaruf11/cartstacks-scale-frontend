/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState } from "react";
import { Form, Input, Button, DatePicker, Switch, InputNumber, Table } from "antd";
import dayjs from "dayjs";
import ProductPickerField from "@/components/admin/ProductPickerField";
import ImageUploadField from "@/components/ui/image-uploader/ImageUploadField";

interface Props {
  initialValues?: any;
  onFinish: (values: any) => void;
  isSaving?: boolean;
}

// Same shared /media/upload architecture used everywhere else (Products,
// Categories, Banners, Popup, Basic Information) — the campaign banner is
// no manually-typed URL.
function BannerField({ value, onChange }: { value?: string; onChange?: (v: string) => void }) {
  return (
    <ImageUploadField
      value={value}
      onChange={(v) => onChange?.(v ?? "")}
      folder="campaign"
      spec="campaignBanner"
      label="Campaign banner"
      emptyValue=""
    />
  );
}

// Bridges ProductPickerField's plain "selected ids" interface with the
// richer per-product config (campaignPrice / campaignStockLimit) the
// campaign form actually needs to save — selecting a product here adds a
// config row for it (both fields left blank/optional), deselecting removes
// its row. The price/stock inputs never touch ProductVariation or
// Inventory directly; they're just form values until saved.
function CampaignProductsField({
  value = [],
  onChange,
}: {
  value?: { productId: string; product?: any; campaignPrice?: number; campaignStockLimit?: number }[];
  onChange?: (rows: any[]) => void;
}) {
  const selectedIds = value.map((v) => v.productId);
  // Filled in as ProductPickerField loads/searches products, so a
  // newly-selected product's name is available for the table below even
  // though `value` (coming from the form) only ever stores the id.
  const [knownProducts, setKnownProducts] = useState<Record<string, any>>({});

  const handleResultsChange = (products: any[]) => {
    setKnownProducts((prev) => {
      const next = { ...prev };
      for (const p of products) next[p.id] = p;
      return next;
    });
  };

  const handleSelectionChange = (ids: string[]) => {
    const next = ids.map((id) => {
      const existing = value.find((v) => v.productId === id);
      return existing ?? { productId: id };
    });
    onChange?.(next);
  };

  const updateRow = (productId: string, patch: Partial<{ campaignPrice: number; campaignStockLimit: number }>) => {
    onChange?.(value.map((v) => (v.productId === productId ? { ...v, ...patch } : v)));
  };

  const columns = [
    {
      title: "Product",
      key: "product",
      render: (_: any, row: any) => (
        <span className="font-medium text-text-secondary">
          {row.product?.name ?? knownProducts[row.productId]?.name ?? row.productId}
        </span>
      ),
    },
    {
      title: "Campaign Price (optional)",
      key: "campaignPrice",
      render: (_: any, row: any) => (
        <InputNumber
          min={0}
          placeholder="Regular price"
          value={row.campaignPrice}
          onChange={(v) => updateRow(row.productId, { campaignPrice: v ?? undefined })}
          className="w-full"
        />
      ),
    },
    {
      title: "Campaign Stock Limit (optional)",
      key: "campaignStockLimit",
      render: (_: any, row: any) => (
        <InputNumber
          min={0}
          placeholder="No limit"
          value={row.campaignStockLimit}
          onChange={(v) => updateRow(row.productId, { campaignStockLimit: v ?? undefined })}
          className="w-full"
        />
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <ProductPickerField
        ordered
        value={selectedIds}
        onChange={handleSelectionChange}
        onResultsChange={handleResultsChange}
      />
      {value.length > 0 && (
        <div>
          <p className="text-sm font-medium text-text-secondary mb-2">
            Configure price / stock limit for selected products
          </p>
          <Table
            dataSource={value}
            columns={columns}
            rowKey="productId"
            pagination={false}
            size="small"
            className="border border-border-subtle rounded-lg overflow-hidden"
          />
        </div>
      )}
    </div>
  );
}

export default function CampaignForm({ initialValues, onFinish, isSaving }: Props) {
  const [form] = Form.useForm();

  const formValues = {
    name: initialValues?.name,
    banner: initialValues?.banner,
    isActive: initialValues?.isActive ?? true,
    dateRange:
      initialValues?.startsAt && initialValues?.endsAt
        ? [dayjs(initialValues.startsAt), dayjs(initialValues.endsAt)]
        : undefined,
    products:
      initialValues?.products?.map((cp: any) => ({
        productId: cp.productId,
        product: cp.product,
        campaignPrice: cp.campaignPrice != null ? Number(cp.campaignPrice) : undefined,
        campaignStockLimit: cp.campaignStockLimit ?? undefined,
      })) ?? [],
  };

  const handleFinish = (values: any) => {
    onFinish({
      name: values.name,
      banner: values.banner,
      isActive: values.isActive,
      startsAt: values.dateRange?.[0]?.toISOString(),
      endsAt: values.dateRange?.[1]?.toISOString(),
      products: (values.products ?? []).map((p: any) => ({
        productId: p.productId,
        campaignPrice: p.campaignPrice,
        campaignStockLimit: p.campaignStockLimit,
      })),
    });
  };

  return (
    <div className="admin-card">
      <Form form={form} layout="vertical" initialValues={formValues} onFinish={handleFinish} className="space-y-6">
        <Form.Item
          name="name"
          label="Campaign Name"
          rules={[{ required: true, message: "Please enter campaign name" }]}
        >
          <Input placeholder="e.g. Black Friday 2026" className="py-2 rounded-lg" />
        </Form.Item>

        <Form.Item
          name="banner"
          label="Campaign Banner"
        >
          <BannerField />
        </Form.Item>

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
          name="products"
          label="Selected Products"
          tooltip="Products participating in this campaign, with an optional campaign price and stock limit for each."
        >
          <CampaignProductsField />
        </Form.Item>

        <div className="flex justify-end pt-4 border-t border-border-subtle">
          <Button
            type="primary"
            htmlType="submit"
            loading={isSaving}
            className="bg-primary hover:bg-primary/90 px-8 h-10 rounded-lg font-semibold"
          >
            Save Campaign
          </Button>
        </div>
      </Form>
    </div>
  );
}
