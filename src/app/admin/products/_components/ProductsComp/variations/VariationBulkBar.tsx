"use client";

import { useMemo, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Input,
  InputNumber,
  Popconfirm,
  Select,
  Tooltip,
} from "antd";
import { DeleteOutlined, FilterOutlined } from "@ant-design/icons";
import { ProductVariation } from "../types";
import {
  AttributeDef,
  VariationValue,
  formatFreeValue,
  isOptionType,
  valueKeyOf,
} from "@/lib/attributeEngine";
import { storedFinalPriceIsOverride } from "@/lib/priceCalc";
import { calcSalePrice, RowStatus } from "./VariationTable";
import WholePriceInput from "@/components/admin/WholePriceInput";
import { bulkPriceResult } from "@/lib/wholePrice";

// ---------------------------------------------------------------------------
// Filters
// ---------------------------------------------------------------------------

export interface VariationFilters {
  /** selected value keys per variation attribute id (empty/absent = no filter) */
  values: Record<string, string[]>;
  sku: string;
  issuesOnly: boolean;
}

export const EMPTY_FILTERS: VariationFilters = { values: {}, sku: "", issuesOnly: false };

export const hasActiveFilters = (f: VariationFilters) =>
  f.sku.trim() !== "" ||
  f.issuesOnly ||
  Object.values(f.values).some((v) => v.length > 0);

/** Indexes of the variations matching every active filter (AND across filters, OR within one attribute). */
export function filterVariationIndexes(
  variations: ProductVariation[],
  variationDefs: AttributeDef[],
  statuses: RowStatus[],
  f: VariationFilters,
): number[] {
  const sku = f.sku.trim().toLowerCase();
  const out: number[] = [];
  variations.forEach((v, i) => {
    if (sku && !(v.sku ?? "").toLowerCase().includes(sku)) return;
    if (f.issuesOnly && statuses[i] === "ok") return;
    for (const def of variationDefs) {
      const wanted = f.values[def.id];
      if (!wanted || wanted.length === 0) continue;
      const val = (v.attributeValues as VariationValue[] | undefined)?.find(
        (x) => x.attributeId === def.id,
      );
      if (!wanted.includes(valueKeyOf(def, val))) return;
    }
    out.push(i);
  });
  return out;
}

// ---------------------------------------------------------------------------
// Bulk change
// ---------------------------------------------------------------------------

export interface BulkChange {
  price?: { mode: "set" | "percent" | "amount"; value: number };
  stock?: { mode: "set" | "adjust"; value: number };
  purchasePrice?: number;
  discount?: { type: "NONE" | "FLAT" | "PERCENTAGE"; value: number };
}


/** Applies a bulk change to ONE variation. Only touches the fields present in `change`. */
export function applyBulkChange(v: ProductVariation, change: BulkChange): ProductVariation {
  const next: ProductVariation = { ...v };
  let priceTouched = false;

  if (change.price) {
    const base = Number(v.price) || 0;
    const { mode, value } = change.price;
    // MP07: NOT rounded. VariationsTab runs bulkChangeIssues() first and refuses the whole change if any row would not get a whole price.
    next.price = bulkPriceResult(base, { mode, value });
    priceTouched = true;
  }
  if (change.purchasePrice !== undefined) {
    next.purchasePrice = Math.max(0, change.purchasePrice);
  }
  if (change.discount) {
    next.discountType = change.discount.type;
    next.discountValue = change.discount.type === "NONE" ? 0 : Math.max(0, change.discount.value);
    priceTouched = true;
  }
  if (change.stock) {
    // `stock` is the form's inventory quantity; the server writes it to
    // Inventory.quantity (never to the deprecated ProductVariation.stock).
    const base = Number(v.stock) || 0;
    const { mode, value } = change.stock;
    next.stock = Math.max(0, Math.round(mode === "set" ? value : base + value));
  }
  // MINI PHASE 00B: keep a manually set final price; recalculate only automatic ones
  if (priceTouched && !storedFinalPriceIsOverride(v)) next.salePrice = calcSalePrice(next);
  return next;
}

// ---------------------------------------------------------------------------
// Toolbar
// ---------------------------------------------------------------------------

interface Props {
  variations: ProductVariation[];
  variationDefs: AttributeDef[];
  filters: VariationFilters;
  onFiltersChange: (f: VariationFilters) => void;
  visibleCount: number;
  selectedCount: number;
  onSelectAllFiltered: () => void;
  onClearSelection: () => void;
  onBulkApply: (change: BulkChange) => void;
  onBulkDelete: () => void;
  /** how the selected rows break down for deletion (edit mode only knows protections) */
  deleteInfo: { deletable: number; protectedCount: number; withOrders: number };
}

export default function VariationBulkBar({
  variations,
  variationDefs,
  filters,
  onFiltersChange,
  visibleCount,
  selectedCount,
  onSelectAllFiltered,
  onClearSelection,
  onBulkApply,
  onBulkDelete,
  deleteInfo,
}: Props) {
  // ---- filter options: the values that actually occur, with counts ----
  const filterOptions = useMemo(() => {
    const out: Record<string, { value: string; label: string }[]> = {};
    for (const def of variationDefs) {
      const counts = new Map<string, { label: string; n: number }>();
      for (const v of variations) {
        const val = (v.attributeValues as VariationValue[] | undefined)?.find(
          (x) => x.attributeId === def.id,
        );
        const key = valueKeyOf(def, val);
        if (!key) continue;
        const label = isOptionType(def.inputType)
          ? (def.options.find((o) => o.id === val?.optionId)?.label ?? key)
          : formatFreeValue(def, val?.value);
        const cur = counts.get(key);
        counts.set(key, { label, n: (cur?.n ?? 0) + 1 });
      }
      out[def.id] = [...counts.entries()].map(([value, { label, n }]) => ({
        value,
        label: `${label} (${n})`,
      }));
    }
    return out;
  }, [variations, variationDefs]);

  const filtered = hasActiveFilters(filters);

  // ---- bulk edit inputs (a field is applied only when it has a value) ----
  const [priceMode, setPriceMode] = useState<"set" | "percent" | "amount">("set");
  const [priceValue, setPriceValue] = useState<number | null>(null);
  const [stockMode, setStockMode] = useState<"set" | "adjust">("set");
  const [stockValue, setStockValue] = useState<number | null>(null);
  const [purchaseValue, setPurchaseValue] = useState<number | null>(null);
  const [discountType, setDiscountType] = useState<"NONE" | "FLAT" | "PERCENTAGE" | undefined>(undefined);
  const [discountValue, setDiscountValue] = useState<number | null>(null);

  const change: BulkChange = {};
  if (priceValue !== null) change.price = { mode: priceMode, value: priceValue };
  if (stockValue !== null) change.stock = { mode: stockMode, value: stockValue };
  if (purchaseValue !== null) change.purchasePrice = purchaseValue;
  if (discountType && (discountType === "NONE" || discountValue !== null)) {
    change.discount = { type: discountType, value: discountValue ?? 0 };
  }
  const signed = (n: number) => `${n >= 0 ? "+" : ""}${n}`;
  const changeLabels = [
    change.price &&
      (change.price.mode === "set"
        ? `price = ${change.price.value}`
        : change.price.mode === "percent"
          ? `price ${signed(change.price.value)}%`
          : `price ${signed(change.price.value)}`),
    change.stock &&
      (change.stock.mode === "set"
        ? `stock = ${change.stock.value}`
        : `stock ${signed(change.stock.value)}`),
    change.purchasePrice !== undefined && `purchase price = ${change.purchasePrice}`,
    change.discount &&
      (change.discount.type === "NONE"
        ? "discount removed"
        : `discount = ${change.discount.value}${change.discount.type === "PERCENTAGE" ? "%" : " ৳"}`),
  ].filter(Boolean) as string[];
  const canApply = changeLabels.length > 0 && selectedCount > 0;

  const resetInputs = () => {
    setPriceValue(null);
    setStockValue(null);
    setPurchaseValue(null);
    setDiscountType(undefined);
    setDiscountValue(null);
  };

  return (
    <div className="space-y-3">
      {/* ---------------------------------------------------------- filters */}
      <div className="rounded-lg border border-border-subtle bg-surface-bg p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-text-secondary/70">
            <FilterOutlined /> Filter variations
          </span>
          {filtered && (
            <Button size="small" type="link" onClick={() => onFiltersChange(EMPTY_FILTERS)}>
              Clear filters
            </Button>
          )}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {variationDefs.map((def) => (
            <Select
              key={def.id}
              mode="multiple"
              allowClear
              showSearch
              optionFilterProp="label"
              maxTagCount="responsive"
              placeholder={`${def.name}: all`}
              value={filters.values[def.id] ?? []}
              onChange={(vals) =>
                onFiltersChange({ ...filters, values: { ...filters.values, [def.id]: vals } })
              }
              options={filterOptions[def.id] ?? []}
            />
          ))}
          <Input
            allowClear
            placeholder="Search SKU…"
            value={filters.sku}
            onChange={(e) => onFiltersChange({ ...filters, sku: e.target.value })}
          />
          <Checkbox
            checked={filters.issuesOnly}
            onChange={(e) => onFiltersChange({ ...filters, issuesOnly: e.target.checked })}
          >
            Only rows needing attention
          </Checkbox>
        </div>
      </div>

      {/* ------------------------------------------------- count + selection */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-text-secondary/80">
          Showing <b>{visibleCount}</b> of <b>{variations.length}</b> variation
          {variations.length === 1 ? "" : "s"}
          {filtered ? " (filtered)" : ""} · <b>{selectedCount}</b> selected
        </span>
        <div className="flex flex-wrap gap-2">
          <Button size="small" disabled={visibleCount === 0} onClick={onSelectAllFiltered}>
            Select all {filtered ? `${visibleCount} filtered` : visibleCount}
          </Button>
          <Button size="small" disabled={selectedCount === 0} onClick={onClearSelection}>
            Clear selection
          </Button>
        </div>
      </div>

      {/* ------------------------------------------------------ bulk actions */}
      {selectedCount > 0 && (
        <div className="rounded-lg border border-primary/20 bg-primary/5 p-3">
          <p className="mb-2 text-sm font-semibold text-text-secondary">
            Bulk edit {selectedCount} selected variation{selectedCount === 1 ? "" : "s"}
            <span className="ml-2 text-xs font-normal text-text-secondary/70">
              Only fields you fill in are changed; unselected variations are never touched.
            </span>
          </p>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs text-text-secondary/70">Sell price</label>
              <div className="flex gap-2">
                <Select
                  value={priceMode}
                  onChange={setPriceMode}
                  style={{ width: 118 }}
                  options={[
                    { value: "set", label: "Set to" },
                    { value: "percent", label: "Change %" },
                    { value: "amount", label: "Change by" },
                  ]}
                />
                {priceMode === "percent" ? (
                  // a percentage may be fractional / negative; the resulting PRICE must still be whole (checked before applying)
                  <InputNumber className="w-full" value={priceValue} placeholder="—" onChange={setPriceValue} />
                ) : (
                  <WholePriceInput
                    className="w-full"
                    value={priceValue}
                    allowNegative={priceMode === "amount"}
                    min={priceMode === "set" ? 0 : undefined}
                    placeholder="—"
                    onChange={setPriceValue}
                  />
                )}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-text-secondary/70">Stock quantity</label>
              <div className="flex gap-2">
                <Select
                  value={stockMode}
                  onChange={setStockMode}
                  style={{ width: 118 }}
                  options={[
                    { value: "set", label: "Set to" },
                    { value: "adjust", label: "Add / remove" },
                  ]}
                />
                <InputNumber
                  className="w-full"
                  value={stockValue}
                  min={stockMode === "set" ? 0 : undefined}
                  precision={0}
                  placeholder="—"
                  onChange={setStockValue}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-text-secondary/70">Purchase price</label>
              <WholePriceInput
                className="w-full"
                min={0}
                value={purchaseValue}
                placeholder="—"
                onChange={setPurchaseValue}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-text-secondary/70">Discount</label>
              <div className="flex gap-2">
                <Select
                  allowClear
                  value={discountType}
                  onChange={(v) => setDiscountType(v)}
                  placeholder="—"
                  style={{ width: 118 }}
                  options={[
                    { value: "NONE", label: "Remove" },
                    { value: "FLAT", label: "Flat (৳)" },
                    { value: "PERCENTAGE", label: "Percent (%)" },
                  ]}
                />
                <InputNumber
                  className="w-full"
                  min={0}
                  disabled={!discountType || discountType === "NONE"}
                  value={discountValue}
                  onChange={setDiscountValue}
                />
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <Popconfirm
              title={`Apply to ${selectedCount} selected variation${selectedCount === 1 ? "" : "s"}?`}
              description={changeLabels.join(" · ")}
              okText="Apply"
              disabled={!canApply}
              onConfirm={() => {
                onBulkApply(change);
                resetInputs();
              }}
            >
              <Button type="primary" disabled={!canApply}>
                Apply to {selectedCount} selected
              </Button>
            </Popconfirm>

            <Popconfirm
              title={`Delete ${deleteInfo.deletable} variation${deleteInfo.deletable === 1 ? "" : "s"}?`}
              description={
                <div className="max-w-xs text-xs">
                  <p>They are removed from the product when you save it.</p>
                  {deleteInfo.protectedCount > 0 && (
                    <p className="mt-1 text-badge-flash">
                      {deleteInfo.protectedCount} selected variation(s) have purchase records and
                      will be kept.
                    </p>
                  )}
                  {deleteInfo.withOrders > 0 && (
                    <p className="mt-1 text-primary">
                      {deleteInfo.withOrders} have order history — orders keep their own record but
                      lose the link to the variation.
                    </p>
                  )}
                </div>
              }
              okText={`Delete ${deleteInfo.deletable}`}
              okButtonProps={{ danger: true }}
              disabled={deleteInfo.deletable === 0}
              onConfirm={onBulkDelete}
            >
              <Tooltip
                title={
                  deleteInfo.deletable === 0
                    ? "Every selected variation is protected by purchase records"
                    : undefined
                }
              >
                <Button danger icon={<DeleteOutlined />} disabled={deleteInfo.deletable === 0}>
                  Delete {deleteInfo.deletable} selected
                </Button>
              </Tooltip>
            </Popconfirm>
          </div>

          {deleteInfo.protectedCount > 0 && (
            <Alert
              className="mt-3"
              type="warning"
              showIcon
              title={`${deleteInfo.protectedCount} selected variation(s) are protected by purchase records and can't be deleted.`}
            />
          )}
        </div>
      )}
    </div>
  );
}
