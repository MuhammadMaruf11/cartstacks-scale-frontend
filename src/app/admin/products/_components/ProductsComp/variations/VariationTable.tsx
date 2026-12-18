/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Avatar, Button, Checkbox, Input, InputNumber, Popconfirm, Space, Table, Tag, Tooltip } from "antd";
import type { ColumnsType } from "antd/es/table";
import { DeleteOutlined, EditOutlined, PictureOutlined } from "@ant-design/icons";
import { ProductVariation } from "../types";
import WholePriceInput from "@/components/admin/WholePriceInput";
import { storedFinalPriceIsOverride } from "@/lib/priceCalc";
import { calcSalePrice as calcWholeSalePrice, variationPriceIssues } from "@/lib/wholePrice";
import {
  AttributeDef,
  VariationValue,
  combinationKeyOf,
  formatFreeValue,
  isOptionType,
} from "@/lib/attributeEngine";

export type RowStatus = "ok" | "incomplete" | "duplicate";

/** purchase / order / cart records pointing at one saved variation */
export interface VariationRefCounts {
  purchaseItems: number;
  orderItems: number;
  cartItems: number;
}

export interface VariationSelection {
  /** indexes (into `variations`) currently selected */
  selected: Set<number>;
  onToggle: (index: number, checked: boolean) => void;
  /** select / clear EVERY currently visible (filtered) row, across pages */
  onToggleAll: (checked: boolean) => void;
}

interface VariationTableProps {
  variations: ProductVariation[];
  variationDefs: AttributeDef[];
  /** show only these rows (the active filter result); omitted = all */
  visibleIndexes?: number[];
  /** enables the checkbox column */
  selection?: VariationSelection;
  /** reference counts by saved variation id (edit mode only) */
  references?: Map<string, VariationRefCounts>;
  onEdit: (index: number) => void;
  onDelete: (index: number) => void;
  /** inline edit of a plain field; never touches attribute values */
  onPatch: (index: number, patch: Partial<ProductVariation>) => void;
}

interface Row extends ProductVariation {
  key: string;
  index: number;
  status: RowStatus;
}

// Not rounded: a fractional result stays visible and is rejected on save (whole-number prices, MP07; see lib/wholePrice).
export function calcSalePrice(v: Pick<ProductVariation, "price" | "discountType" | "discountValue">): number {
  return calcWholeSalePrice(v);
}

/** Status of every row: incomplete (missing a value) or duplicate (same combination). */
export function rowStatuses(
  variations: ProductVariation[],
  variationDefs: AttributeDef[],
): RowStatus[] {
  if (variationDefs.length === 0) return variations.map(() => "ok");
  const keys = variations.map((v) =>
    combinationKeyOf(variationDefs, v.attributeValues as VariationValue[] | undefined),
  );
  const count = new Map<string, number>();
  keys.forEach((k) => k && count.set(k, (count.get(k) ?? 0) + 1));
  return keys.map((k) => (!k ? "incomplete" : (count.get(k) ?? 0) > 1 ? "duplicate" : "ok"));
}

function ValueCell({ def, value }: { def: AttributeDef; value?: VariationValue }) {
  if (!value) return <span className="text-badge-discount">—</span>;
  if (isOptionType(def.inputType)) {
    const o = def.options.find((x) => x.id === value.optionId);
    if (!o) return <span className="text-badge-discount">—</span>;
    return (
      <span className="inline-flex items-center gap-1.5">
        {o.colorHex && (
          <span
            className="inline-block h-3.5 w-3.5 rounded-full border border-border-subtle"
            style={{ backgroundColor: o.colorHex }}
          />
        )}
        {o.label}
      </span>
    );
  }
  const text = formatFreeValue(def, value.value);
  return text ? <span>{text}</span> : <span className="text-badge-discount">—</span>;
}

export default function VariationTable({
  variations,
  variationDefs,
  visibleIndexes,
  selection,
  references,
  onEdit,
  onDelete,
  onPatch,
}: VariationTableProps) {
  const statuses = rowStatuses(variations, variationDefs);
  const visible = visibleIndexes ? new Set(visibleIndexes) : null;
  const dataSource: Row[] = variations
    .map((variation, index) => ({
      ...variation,
      key: variation.id ?? `variation-${index}`,
      index,
      status: statuses[index],
    }))
    .filter((r) => !visible || visible.has(r.index));

  const refsOf = (r: Row): VariationRefCounts | undefined =>
    r.id ? references?.get(r.id) : undefined;

  const allChecked =
    !!selection && dataSource.length > 0 && dataSource.every((r) => selection.selected.has(r.index));
  const someChecked =
    !!selection && !allChecked && dataSource.some((r) => selection.selected.has(r.index));

  const attributeColumns: ColumnsType<Row> = variationDefs.map((def) => ({
    title: def.name,
    key: `attr-${def.id}`,
    render: (_, record) => (
      <ValueCell
        def={def}
        value={(record.attributeValues as VariationValue[] | undefined)?.find(
          (v) => v.attributeId === def.id,
        )}
      />
    ),
  }));

  const selectColumn: ColumnsType<Row> = selection
    ? [
        {
          key: "select",
          width: 44,
          fixed: "left",
          title: (
            <Checkbox
              aria-label="Select all filtered variations"
              checked={allChecked}
              indeterminate={someChecked}
              disabled={dataSource.length === 0}
              onChange={(e) => selection.onToggleAll(e.target.checked)}
            />
          ),
          render: (_, r) => (
            <Checkbox
              aria-label={`Select variation ${r.index + 1}`}
              checked={selection.selected.has(r.index)}
              onChange={(e) => selection.onToggle(r.index, e.target.checked)}
            />
          ),
        },
      ]
    : [];

  const columns: ColumnsType<Row> = [
    ...selectColumn,
    { title: "No.", key: "no", width: 56, render: (_, r) => r.index + 1 },
    {
      title: "Image",
      dataIndex: "image",
      key: "image",
      width: 64,
      render: (image) => {
        let imageUrl: string | null = null;
        if (typeof image === "string") imageUrl = image;
        else if (image) {
          imageUrl =
            image.url ||
            image.thumbUrl ||
            (image.originFileObj ? URL.createObjectURL(image.originFileObj) : null);
        }
        return imageUrl ? (
          <Avatar shape="square" size={36} src={imageUrl} />
        ) : (
          <Avatar shape="square" size={36} icon={<PictureOutlined />} className="bg-surface-muted text-text-muted" />
        );
      },
    },
    ...attributeColumns,
    {
      title: "SKU",
      key: "sku",
      width: 170,
      render: (_, r) => (
        <Input
          size="small"
          value={r.sku ?? ""}
          placeholder="SKU"
          onChange={(e) => onPatch(r.index, { sku: e.target.value })}
        />
      ),
    },
    {
      title: "Price",
      key: "price",
      width: 120,
      render: (_, r) => (
        <WholePriceInput
          size="small"
          min={0}
          className="w-full"
          value={r.price}
          onChange={(v) => {
            const price = v ?? 0;
            // MINI PHASE 00B: a manually set final price is kept - only an automatic one follows the new price
            if (storedFinalPriceIsOverride(r)) {
              onPatch(r.index, { price, finalPriceOverride: Number(r.salePrice) });
              return;
            }
            onPatch(r.index, {
              price,
              salePrice: calcSalePrice({ ...r, price }),
              finalPriceOverride: null,
            });
          }}
        />
      ),
    },
    {
      title: "Sale",
      key: "salePrice",
      width: 100,
      render: (_, r) => {
        const sale = r.salePrice ?? calcSalePrice(r);
        const discounted = r.discountType && r.discountType !== "NONE";
        return (
          <Tooltip title={discounted ? (r.discountType === "PERCENTAGE" ? `${r.discountValue}% off` : `৳ ${r.discountValue} off`) : "No discount"}>
            <span
              className={Number.isInteger(Number(sale)) ? (discounted ? "font-semibold text-tertiary" : "text-text-secondary/70") : "font-semibold text-red-600"}
              title={variationPriceIssues(r).join(" · ") || undefined}
            >
              ৳ {sale}
            </span>
          </Tooltip>
        );
      },
    },
    {
      title: "Stock",
      key: "stock",
      width: 100,
      render: (_, r) => (
        <InputNumber
          size="small"
          min={0}
          precision={0}
          className="w-full"
          status={r.stock === 0 ? "warning" : undefined}
          value={r.stock}
          onChange={(v) => onPatch(r.index, { stock: v ?? 0 })}
        />
      ),
    },
    ...(variationDefs.length > 0 || references
      ? ([
          {
            title: "Check",
            key: "status",
            width: 130,
            render: (_: unknown, r: Row) => {
              const refs = refsOf(r);
              return (
                <div className="flex flex-col items-start gap-1">
                  {r.status === "ok" ? (
                    <Tag color="green" className="m-0">OK</Tag>
                  ) : r.status === "duplicate" ? (
                    <Tag color="red" className="m-0">Duplicate</Tag>
                  ) : (
                    <Tag color="orange" className="m-0">Incomplete</Tag>
                  )}
                  {refs && refs.purchaseItems > 0 && (
                    <Tooltip title={`${refs.purchaseItems} purchase record(s) — this variation can't be deleted`}>
                      <Tag color="gold" className="m-0">Purchases</Tag>
                    </Tooltip>
                  )}
                  {refs && refs.orderItems > 0 && (
                    <Tooltip title={`${refs.orderItems} order item(s) reference this variation`}>
                      <Tag color="blue" className="m-0">Orders</Tag>
                    </Tooltip>
                  )}
                </div>
              );
            },
          },
        ] as ColumnsType<Row>)
      : []),
    {
      title: "Action",
      key: "action",
      width: 110,
      fixed: "right",
      render: (_, record) => {
        const refs = refsOf(record);
        const protectedRow = !!refs && refs.purchaseItems > 0;
        const orders = refs?.orderItems ?? 0;
        return (
          <Space>
            <Button size="small" variant="filled" color="blue" onClick={() => onEdit(record.index)} aria-label="Edit variation">
              <EditOutlined />
            </Button>
            {protectedRow ? (
              <Tooltip title="Has purchase records — it can't be deleted">
                <Button size="small" variant="filled" color="red" icon={<DeleteOutlined />} disabled aria-label="Delete variation (protected)" />
              </Tooltip>
            ) : (
              <Popconfirm
                title="Delete variation?"
                description={
                  orders > 0
                    ? `${orders} order item(s) reference it; their order history is kept but loses the link. It is removed when you save the product.`
                    : "It is removed when you save the product."
                }
                okText="Delete"
                okButtonProps={{ danger: true }}
                onConfirm={() => onDelete(record.index)}
              >
                <Button size="small" variant="filled" color="red" icon={<DeleteOutlined />} aria-label="Delete variation" />
              </Popconfirm>
            )}
          </Space>
        );
      },
    },
  ];

  return (
    <Table<Row>
      columns={columns}
      dataSource={dataSource}
      pagination={dataSource.length > 10 ? { defaultPageSize: 20, showSizeChanger: true, pageSizeOptions: [10, 20, 50, 100] } : false}
      scroll={{ x: "max-content" }}
      size="small"
      rowClassName={(r) =>
        r.status === "duplicate" ? "bg-badge-discount/10" : r.status === "incomplete" ? "bg-badge-flash/10" : ""
      }
      locale={{ emptyText: visible ? "No variations match the current filters." : "No variations yet." }}
    />
  );
}
