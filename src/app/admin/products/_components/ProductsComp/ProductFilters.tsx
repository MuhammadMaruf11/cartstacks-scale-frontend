import { useState } from "react";
import { Input, Select, Button, DatePicker } from "antd";
import dayjs from "dayjs";
import Link from "next/link";
import { CgSearch, CgAdd, CgOptions, CgClose } from "react-icons/cg";
import { useCategories } from "@/hooks/useCategories";
import { usePermissions } from "@/hooks/usePermissions";

export interface ProductFilterValues {
  categoryId?: string;
  isActive?: string;
  stockStatus?: string;
  hasCampaign?: string;
  hasFlashSale?: string;
  minPrice?: string;
  maxPrice?: string;
  minSalePrice?: string;
  maxSalePrice?: string;
  hasMultipleVariations?: string;
  createdFrom?: string;
  createdTo?: string;
  updatedFrom?: string;
  updatedTo?: string;
  sortBy?: string;
}

interface ProductFiltersProps {
  searchText: string;
  onSearchChange: (value: string) => void;
  filters: ProductFilterValues;
  onFiltersChange: (filters: ProductFilterValues) => void;
}

const SORT_OPTIONS = [
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "name_asc", label: "Name A-Z" },
  { value: "name_desc", label: "Name Z-A" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
  { value: "stock_asc", label: "Stock: Low to High" },
  { value: "stock_desc", label: "Stock: High to Low" },
  { value: "updated_desc", label: "Recently Updated" },
  { value: "best_selling", label: "Best Selling" },
];

const STOCK_OPTIONS = [
  { value: "in_stock", label: "In Stock" },
  { value: "out_of_stock", label: "Out of Stock" },
  { value: "low_stock", label: "Low Stock" },
];

export default function ProductFilters({
  searchText,
  onSearchChange,
  filters,
  onFiltersChange,
}: ProductFiltersProps) {
  const [showMore, setShowMore] = useState(false);
  const { hasPermission } = usePermissions();
  const { data: categoryData } = useCategories();
  const categories: { id: string; name: string }[] =
    categoryData?.data?.data ?? categoryData?.data ?? [];

  const set = (patch: Partial<ProductFilterValues>) =>
    onFiltersChange({ ...filters, ...patch });

  const activeCount = Object.values(filters).filter(
    (v) => v !== undefined && v !== "",
  ).length;

  return (
    <div className="admin-card mb-6 shadow-xs">
      {/* Top Bar: Search, Category, Sort, More Filters, Add Product */}
      <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-4">
        <div className="flex flex-col sm:flex-row gap-3 flex-wrap items-center w-full lg:w-auto">
          <div className="w-full sm:w-72">
            <Input
              placeholder="Search by name, SKU, slug..."
              value={searchText}
              onChange={(e) => onSearchChange(e.target.value)}
              size="large"
              prefix={<CgSearch className="text-text-muted mr-2 text-lg" />}
              className="rounded-lg border-border-subtle hover:border-primary focus:border-primary"
              allowClear
            />
          </div>
          <Select
            className="w-full sm:w-48"
            size="large"
            placeholder="Category"
            allowClear
            value={filters.categoryId || undefined}
            onChange={(v) => set({ categoryId: v })}
            options={categories.map((c) => ({ value: c.id, label: c.name }))}
          />
          <Select
            className="w-full sm:w-48"
            size="large"
            placeholder="Sort by"
            value={filters.sortBy || "newest"}
            onChange={(v) => set({ sortBy: v })}
            options={SORT_OPTIONS}
          />
          <Button
            size="large"
            onClick={() => setShowMore((s) => !s)}
            className={`mb-0! flex items-center justify-center gap-1.5 rounded-lg border-border-subtle ${
              showMore || activeCount > 0
                ? "bg-primary/5 text-primary border-primary/20"
                : "text-text-secondary hover:text-primary hover:border-primary/20"
            }`}
          >
            <CgOptions className="text-lg" />
            <span>More filters</span>
            {activeCount > 0 && (
              <span className="ml-1 px-1.5 py-0.5 text-xs font-semibold bg-primary text-white rounded-full">
                {activeCount}
              </span>
            )}
          </Button>
        </div>

        {/* <div className="flex gap-2">
          {hasPermission("products.import") && (
            <Link
              href="/admin/products/bulk-upload"
              className="bg-tertiary hover:bg-tertiary/90 text-white px-5 py-2.5 rounded-lg transition-colors duration-200 flex items-center justify-center font-medium text-sm shadow-xs shrink-0"
            >
              <CgAdd className="w-5 h-5 mr-1.5" />
              Bulk Upload
            </Link>
          )}
          <Link
            href="/admin/products/create"
            className="admin-btn admin-btn-primary"
          >
            <CgAdd className="w-5 h-5 mr-1.5" />
            Add New Product
          </Link>
        </div> */}
      </div>

      {/* Expanded Advanced Filters Section */}
      {showMore && (
        <div className="mt-4 pt-4 border-t border-border-subtle animate-fadeIn">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <Select
              size="large"
              placeholder="Status"
              allowClear
              value={filters.isActive || undefined}
              onChange={(v) => set({ isActive: v })}
              options={[
                { value: "true", label: "Published" },
                { value: "false", label: "Unpublished" },
              ]}
              className="w-full"
            />
            <Select
              size="large"
              placeholder="Stock status"
              allowClear
              value={filters.stockStatus || undefined}
              onChange={(v) => set({ stockStatus: v })}
              options={STOCK_OPTIONS}
              className="w-full"
            />
            <Select
              size="large"
              placeholder="Campaign"
              allowClear
              value={filters.hasCampaign || undefined}
              onChange={(v) => set({ hasCampaign: v })}
              options={[
                { value: "true", label: "In a campaign" },
                { value: "false", label: "Not in a campaign" },
              ]}
              className="w-full"
            />
            <Select
              size="large"
              placeholder="Flash Sale"
              allowClear
              value={filters.hasFlashSale || undefined}
              onChange={(v) => set({ hasFlashSale: v })}
              options={[
                { value: "true", label: "In a flash sale" },
                { value: "false", label: "Not in a flash sale" },
              ]}
              className="w-full"
            />
            <Input
              size="large"
              placeholder="Min price"
              type="number"
              value={filters.minPrice || ""}
              onChange={(e) => set({ minPrice: e.target.value || undefined })}
            />
            <Input
              size="large"
              placeholder="Max price"
              type="number"
              value={filters.maxPrice || ""}
              onChange={(e) => set({ maxPrice: e.target.value || undefined })}
            />
            <Input
              size="large"
              placeholder="Min sale price"
              type="number"
              value={filters.minSalePrice || ""}
              onChange={(e) =>
                set({ minSalePrice: e.target.value || undefined })
              }
            />
            <Input
              size="large"
              placeholder="Max sale price"
              type="number"
              value={filters.maxSalePrice || ""}
              onChange={(e) =>
                set({ maxSalePrice: e.target.value || undefined })
              }
            />
            <Select
              size="large"
              placeholder="Variations"
              allowClear
              value={filters.hasMultipleVariations || undefined}
              onChange={(v) => set({ hasMultipleVariations: v })}
              options={[
                { value: "true", label: "Multiple variations" },
                { value: "false", label: "Single variation" },
              ]}
              className="w-full"
            />
            <div>
              <label className="block text-xs font-medium text-text-secondary/80 mb-1">
                Created date range
              </label>
              <DatePicker.RangePicker
                size="large"
                className="w-full"
                value={
                  filters.createdFrom && filters.createdTo
                    ? [dayjs(filters.createdFrom), dayjs(filters.createdTo)]
                    : null
                }
                onChange={(range) =>
                  set({
                    createdFrom: range?.[0]?.startOf("day").toISOString(),
                    createdTo: range?.[1]?.endOf("day").toISOString(),
                  })
                }
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-text-secondary/80 mb-1">
                Updated date range
              </label>
              <DatePicker.RangePicker
                size="large"
                className="w-full"
                value={
                  filters.updatedFrom && filters.updatedTo
                    ? [dayjs(filters.updatedFrom), dayjs(filters.updatedTo)]
                    : null
                }
                onChange={(range) =>
                  set({
                    updatedFrom: range?.[0]?.startOf("day").toISOString(),
                    updatedTo: range?.[1]?.endOf("day").toISOString(),
                  })
                }
              />
            </div>
            <div className="flex items-end">
              <Button
                size="large"
                onClick={() => onFiltersChange({})}
                className="mb-0! w-full flex items-center justify-center gap-1.5 text-badge-discount border-badge-discount/30 bg-badge-discount/10 hover:border-badge-discount/30"
              >
                <CgClose className="text-base" />
                <span>Clear all filters</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
