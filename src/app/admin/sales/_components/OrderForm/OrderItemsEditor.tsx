/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState } from "react";
import { Button, Empty, Input, InputNumber, Select, Table, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { useAdminOrderProducts } from "@/hooks/useOrders";
import { useDebounce } from "@/hooks/useDebounce";
import type { FormErrors, FormLine } from "@/lib/orderForm";

const taka = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `৳${v.toLocaleString("en-BD")}`);
const unwrapList = (res: any): any[] => {
  const v = res?.data?.data ?? res?.data ?? res;
  return Array.isArray(v) ? v : [];
};

interface Props {
  lines: FormLine[];
  onChange: (lines: FormLine[]) => void;
  errors: FormErrors;
  /** third-party: every line needs the price the platform charged. website: the price is the catalogue / sold price. */
  kind: "WEBSITE" | "THIRD_PARTY";
  /** items and prices cannot be changed (order state) */
  locked?: boolean;
  lockedReason?: string;
  /** may the user type a price at all */
  canEditPrice: boolean;
}

// Product list of an order: pick from the catalogue (search by name or SKU) or type a SKU. The same editor serves Create and
// Edit and both kinds, like the variation picker of the Product screens.
export default function OrderItemsEditor({ lines, onChange, errors, kind, locked, lockedReason, canEditPrice }: Props) {
  const [search, setSearch] = useState("");
  const [skuText, setSkuText] = useState("");
  const debounced = useDebounce(search, 350);
  const productsQ = useAdminOrderProducts(debounced);
  const products = unwrapList(productsQ.data);

  const options = products.map((p: any) => ({
    label: p.name,
    title: p.name,
    options: (p.variations ?? []).map((v: any) => ({
      value: `${p.id}|${v.id}`,
      label: (
        <div className="flex items-center justify-between gap-2">
          <span className="truncate">
            {p.name}
            {v.label ? ` — ${v.label}` : ""} <span className="text-xs text-text-muted">{v.sku ?? "no SKU"}</span>
          </span>
          <span className="shrink-0 text-xs">
            {taka(Number(v.unitPrice))} · stock {v.stock ?? "n/a"}
          </span>
        </div>
      ),
      product: p,
      variation: v,
    })),
  }));

  const addFromCatalogue = (_value: string, option: any) => {
    const { product, variation } = option as { product: any; variation: any };
    const existing = lines.findIndex((l) => l.productVariationId === variation.id);
    if (existing >= 0) {
      onChange(lines.map((l, i) => (i === existing ? { ...l, quantity: l.quantity + 1 } : l)));
    } else {
      onChange([
        ...lines,
        {
          key: variation.id,
          productId: product.id,
          productVariationId: variation.id,
          sku: variation.sku ?? "",
          name: product.name,
          label: variation.label ?? null,
          quantity: 1,
          // the catalogue price is shown for both kinds; a website order's server prices a new line itself unless it is edited
          unitPrice: Number(variation.unitPrice),
          priceEdited: false,
          stock: variation.stock ?? null,
        },
      ]);
    }
    setSearch("");
  };

  const addBySku = () => {
    const sku = skuText.trim();
    if (!sku) return;
    if (lines.some((l) => l.sku.trim().toLowerCase() === sku.toLowerCase())) {
      setSkuText("");
      return;
    }
    onChange([...lines, { key: `sku-${sku}-${lines.length}`, sku, name: sku, quantity: 1, unitPrice: null, priceEdited: false }]);
    setSkuText("");
  };

  const patch = (i: number, p: Partial<FormLine>) => onChange(lines.map((l, idx) => (idx === i ? { ...l, ...p } : l)));

  const columns: ColumnsType<FormLine> = [
    {
      title: "Product",
      key: "product",
      render: (_: unknown, l, i) => (
        <div className="min-w-[160px]">
          <div className="font-medium">{l.name}</div>
          <div className="text-xs text-text-muted">
            {l.label ? `${l.label} · ` : ""}SKU: {l.sku || "—"}
            {l.stock !== null && l.stock !== undefined ? ` · stock ${l.stock}` : ""}
          </div>
          {errors[`line.${i}.sku`] && <div className="text-xs text-red-600">{errors[`line.${i}.sku`]}</div>}
        </div>
      ),
    },
    {
      title: "Quantity",
      key: "quantity",
      width: 120,
      render: (_: unknown, l, i) => (
        <div>
          <InputNumber
            min={1}
            max={100000}
            precision={0}
            value={l.quantity}
            disabled={locked}
            status={errors[`line.${i}.quantity`] ? "error" : undefined}
            aria-label={`Quantity of ${l.name}`}
            onChange={(v) => patch(i, { quantity: Number(v ?? 1) })}
          />
          {errors[`line.${i}.quantity`] && <div className="text-xs text-red-600">{errors[`line.${i}.quantity`]}</div>}
        </div>
      ),
    },
    {
      title: kind === "THIRD_PARTY" ? "Unit price (as charged)" : "Unit price",
      key: "unitPrice",
      width: 170,
      render: (_: unknown, l, i) => (
        <div>
          <InputNumber
            min={0}
            precision={2}
            prefix="৳"
            value={l.unitPrice ?? undefined}
            disabled={locked || !canEditPrice}
            status={errors[`line.${i}.unitPrice`] ? "error" : undefined}
            aria-label={`Unit price of ${l.name}`}
            onChange={(v) => patch(i, { unitPrice: v === null || v === undefined ? null : Number(v), priceEdited: true })}
          />
          {errors[`line.${i}.unitPrice`] && <div className="text-xs text-red-600">{errors[`line.${i}.unitPrice`]}</div>}
          {kind === "WEBSITE" && l.priceEdited && <Tag className="mt-1" color="gold">price changed</Tag>}
        </div>
      ),
    },
    { title: "Line total", key: "total", width: 110, align: "right", render: (_: unknown, l) => taka(l.unitPrice === null ? null : Math.round(l.unitPrice * 100 * l.quantity) / 100) },
    {
      title: "",
      key: "remove",
      width: 56,
      render: (_: unknown, _l, i) => (
        <Button
          danger
          type="text"
          icon={<DeleteOutlined />}
          disabled={locked}
          aria-label="Remove item"
          onClick={() => onChange(lines.filter((_x, idx) => idx !== i))}
        />
      ),
    },
  ];

  return (
    <div>
      {locked && lockedReason && <div className="mb-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">{lockedReason}</div>}
      {!locked && (
        <div className="mb-3 grid gap-2 md:grid-cols-[1fr_auto]">
          <Select
            showSearch
            filterOption={false}
            value={null as any}
            placeholder="Search a product by name or SKU…"
            onSearch={setSearch}
            onSelect={addFromCatalogue as any}
            loading={productsQ.isFetching}
            options={options as any}
            notFoundContent={productsQ.isFetching ? "Searching…" : "No orderable product found. You can add an item by SKU instead."}
            className="w-full"
            aria-label="Search products"
          />
          <Input.Search
            value={skuText}
            onChange={(e) => setSkuText(e.target.value)}
            onSearch={addBySku}
            enterButton={<PlusOutlined />}
            placeholder="Or type a SKU and press Enter"
            maxLength={100}
            aria-label="Add item by SKU"
          />
        </div>
      )}
      {errors.lines && <div className="mb-2 text-sm text-red-600">{errors.lines}</div>}
      <Table
        size="small"
        rowKey="key"
        pagination={false}
        columns={columns}
        dataSource={lines}
        scroll={{ x: 640 }}
        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No items yet. Search for a product above." /> }}
      />
    </div>
  );
}
