"use client";

import { Input, Select, Button } from "antd";
import { SearchOutlined, FilterOutlined, ReloadOutlined } from "@ant-design/icons";

interface InventoryFiltersProps {
  search: string;
  onSearchChange: (value: string) => void;
  stockStatus?: "in-stock" | "low-stock" | "out-of-stock";
  onStockStatusChange: (value?: "in-stock" | "low-stock" | "out-of-stock") => void;
  onReset: () => void;
}

const InventoryFilters = ({
  search,
  onSearchChange,
  stockStatus,
  onStockStatusChange,
  onReset,
}: InventoryFiltersProps) => {
  return (
    <div className="admin-card grid grid-cols-1 md:grid-cols-4 gap-4 mb-4 p-4">
      <div>
        <Input
          placeholder="Search by product name or SKU..."
          prefix={<SearchOutlined className="text-text-muted" />}
          className="w-full h-10 rounded-lg"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          allowClear
        />
      </div>
      <div className="md:col-span-2">
        <Select
          placeholder="Stock Status"
          className="w-full h-10"
          allowClear
          value={stockStatus}
          onChange={onStockStatusChange}
          options={[
            { value: "low-stock", label: "Low Stock" },
            { value: "out-of-stock", label: "Out of Stock" },
          ]}
        />
      </div>
      <div className="flex gap-2">
        <Button
          icon={<ReloadOutlined />}
          className="h-10 flex-1"
          onClick={onReset}
        >
          Reset
        </Button>
      </div>
    </div>
  );
};

export default InventoryFilters;
