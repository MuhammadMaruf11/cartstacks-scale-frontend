/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React from "react";
import { Input, Select, DatePicker } from "antd";
import { SearchOutlined } from "@ant-design/icons";

interface Props {
  onFilterChange: (filters: any) => void;
}

export default function InventoryHistoryFilters({ onFilterChange }: Props) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pb-4 border-b border-border-subtle">
      {/* সার্চ ইনপুট */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-text-secondary/80 mb-1.5">
          Search Product / SKU
        </label>
        <Input
          placeholder="Search by product name or SKU..."
          prefix={<SearchOutlined className="text-text-muted" />}
          onChange={(e) => onFilterChange({ search: e.target.value })}
          className="rounded-xl py-2"
        />
      </div>

      {/* ট্রানজ্যাকশন টাইপ ফিল্টার */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-text-secondary/80 mb-1.5">
          Movement Type
        </label>
        <Select
          defaultValue="ALL"
          className="w-full"
          onChange={(value) => onFilterChange({ type: value })}
          options={[
            { value: "ALL", label: "All Movements" },
            { value: "IN", label: "Stock In (Restock)" },
            { value: "OUT", label: "Stock Out (Sale)" },
            { value: "ADJUSTMENT", label: "Manual Adjustment" },
            { value: "RETURN", label: "Return" },
          ]}
        />
      </div>

      {/* ডেট রেঞ্জ ফিল্টার */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-text-secondary/80 mb-1.5">
          Date Range
        </label>
        <DatePicker.RangePicker
          className="w-full rounded-xl py-2"
          onChange={(dates) => onFilterChange({ dateRange: dates })}
        />
      </div>
    </div>
  );
}