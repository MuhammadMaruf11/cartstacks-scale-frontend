"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */

import { DatePicker, Input, Select, Button } from "antd";
import { SearchOutlined, ReloadOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { SOURCE_OPTIONS } from "../types/orderSource";
import { useOrderPlatforms } from "@/hooks/useOrders";
import {
  PAYMENT_STATUS_LABEL,
  LABEL_TO_STATUS,
  STATUS_TO_LABEL,
  getStatusDisplayLabel,
} from "../types/orderStatusMap";

export interface OrderFilterValues {
  search: string;
  status?: string; // backend enum value, e.g. READY_TO_SHIP
  paymentStatus?: string;
  dateFrom?: string; // YYYY-MM-DD
  dateTo?: string;
  paymentMethod?: string;
  source?: "admin" | "storefront" | "imported";
  sourcePlatform?: string; // OrderSource value or UNKNOWN
  platform?: string; // 11EG: platform name from /orders/platforms (Bikubuy = website orders)
  sku?: string; // 11EK: SKU of any item in the order (ProductVariation.sku)
}

interface OrderFiltersProps {
  values: OrderFilterValues;
  onChange: (patch: Partial<OrderFilterValues>) => void;
  onReset: () => void;
  // Hide the status picker on the per-status pages (already scoped by route).
  hideStatus?: boolean;
}

type PlatformItem = {
  name: string;
  orderCount: number;
};

// All filtering happens on the server (see OrdersService.findAll) — this
// component only collects the values. No fake/sample customer list: search
// matches the real order number, customer name and phone.
export default function OrderFilters({
  values,
  onChange,
  onReset,
  hideStatus,
}: OrderFiltersProps) {
  const platforms = useOrderPlatforms();

  const rawPlatforms = (platforms.data as any)?.data ?? platforms.data;
  const platformList: PlatformItem[] = Array.isArray(rawPlatforms)
    ? rawPlatforms
    : Array.isArray(rawPlatforms?.data)
      ? rawPlatforms.data
      : [];

  return (
    <div className="bg-surface-bg p-4 rounded-xl border border-border-subtle mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-center">
      <Input
        placeholder="Order no, customer, phone, platform or SKU"
        prefix={<SearchOutlined className="text-text-muted" />}
        value={values.search}
        onChange={(e) => onChange({ search: e.target.value })}
        allowClear
      />
      <Input
        placeholder="SKU (any item in the order)"
        aria-label="Filter by SKU"
        prefix={<SearchOutlined className="text-text-muted" />}
        value={values.sku ?? ""}
        onChange={(e) => onChange({ sku: e.target.value || undefined })}
        allowClear
      />
      {!hideStatus && (
        <Select
          placeholder="All statuses"
          allowClear
          value={values.status}
          onChange={(v) => onChange({ status: v })}
          options={Object.keys(LABEL_TO_STATUS).map((label) => ({
            value: LABEL_TO_STATUS[label],
            label: getStatusDisplayLabel(
              STATUS_TO_LABEL[LABEL_TO_STATUS[label]],
            ),
          }))}
        />
      )}
      <Select
        placeholder="Payment status"
        allowClear
        value={values.paymentStatus}
        onChange={(v) => onChange({ paymentStatus: v })}
        options={Object.entries(PAYMENT_STATUS_LABEL).map(([value, label]) => ({
          value,
          label,
        }))}
      />
      <Select
        placeholder="Payment method"
        allowClear
        value={values.paymentMethod}
        onChange={(v) => onChange({ paymentMethod: v })}
        options={[{ value: "cod", label: "Cash on Delivery" }]}
      />
      <Select
        placeholder="Sales platform"
        allowClear
        value={values.sourcePlatform}
        onChange={(v) => onChange({ sourcePlatform: v })}
        options={[
          ...SOURCE_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
          { value: "UNKNOWN", label: "Not recorded (older orders)" },
        ]}
      />
      <Select
        placeholder="Platform"
        allowClear
        showSearch
        optionFilterProp="label"
        loading={platforms.isLoading}
        value={values.platform}
        onChange={(v) => onChange({ platform: v })}
        options={platformList.map((p) => ({
          value: p.name,
          label: `${p.name} (${p.orderCount})`,
        }))}
      />
      <Select
        placeholder="Created by"
        allowClear
        value={values.source}
        onChange={(v) => onChange({ source: v })}
        options={[
          { value: "storefront", label: "Customer checkout" },
          { value: "admin", label: "An admin (manual order)" },
          { value: "imported", label: "Third-party import" },
        ]}
      />
      <DatePicker
        placeholder="From date"
        className="w-full"
        value={values.dateFrom ? dayjs(values.dateFrom) : null}
        onChange={(_, s) => onChange({ dateFrom: (s as string) || undefined })}
      />
      <DatePicker
        placeholder="To date"
        className="w-full"
        value={values.dateTo ? dayjs(values.dateTo) : null}
        onChange={(_, s) => onChange({ dateTo: (s as string) || undefined })}
      />
      <Button onClick={onReset} icon={<ReloadOutlined />} className="w-full">
        Reset filters
      </Button>
    </div>
  );
}
