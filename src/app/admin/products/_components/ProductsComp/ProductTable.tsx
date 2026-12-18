/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import FormAndTableLoader from "@/app/admin/_components/ui/GlobalLoader";
import { SerialNo } from "@/app/admin/utils/SerialNo";
import { useDeleteProduct, useUpdateProductFlags } from "@/hooks/useProducts";
import { usePermissions } from "@/hooks/usePermissions";
import { canInlineEdit, variationPriceOf } from "@/lib/inlineProductEdit";
import InlineNumberEditor from "./InlineNumberEditor";
import PriceEditModal from "./PriceEditModal";
import ProductAnalyticsBadges, { type AnalyticsStatus } from "./ProductAnalyticsBadges";
import type { ProductMetrics } from "@/lib/productAnalytics";
import {
  Button,
  Checkbox,
  Dropdown,
  Grid,
  Modal,
  Pagination,
  Popover,
  Table,
  Tag,
} from "antd";
import type { MenuProps } from "antd";
import type { TablePaginationConfig } from "antd/es/table";
import { BiChevronDown } from "react-icons/bi";
import Image from "next/image";
import { useRouter } from "next/navigation";
import type React from "react";

interface ProductTableProps {
  dataSource: any[];
  isLoading: boolean;
  pagination: TablePaginationConfig;
  // P7 bulk selection (explicit ids, preserved across pages). Omit both to render
  // the table exactly as before.
  selectedRowKeys?: React.Key[];
  onSelectionChange?: (keys: React.Key[]) => void;
  // MINI PHASE 14B - per-product analytics beside the name. Omit (or pass undefined) and nothing analytics-related renders:
  // that is the state for users without product_analytics.view.
  analytics?: { status: AnalyticsStatus; byProduct: Record<string, ProductMetrics> };
}

type FlagField =
  | "isActive"
  | "isPublished"
  | "isNew"
  | "isFeatured"
  | "isBestSelling";

const money = (n: number) => `৳${n.toLocaleString("en-US")}`;
const num = (v: unknown): number | null => {
  const n = Number(v);
  return v === null || v === undefined || v === "" || Number.isNaN(n)
    ? null
    : n;
};

// A variation's display name from its attribute values ("Red / XL"); "Default" when it has none.
function variationName(v: any): string {
  const parts = (v?.attributeValues ?? [])
    .map((av: any) => av?.option?.label ?? av?.customValue)
    .filter(Boolean);
  return parts.length ? parts.join(" / ") : v?.sku || "Default";
}
const variationStock = (v: any): number =>
  Number(v?.stock ?? v?.inventory?.quantity ?? 0) || 0;
// Selling price after discount = the shared pricing result the API already computed
// (campaign / flash sale / sale price); never recalculated in the browser.
const afterDiscount = (v: any): number | null =>
  num(v?.effectivePrice) ?? num(v?.salePrice) ?? num(v?.price);

function range(values: (number | null)[]): string {
  const xs = values.filter((x): x is number => x !== null);
  if (xs.length === 0) return "—";
  const lo = Math.min(...xs);
  const hi = Math.max(...xs);
  return lo === hi ? money(lo) : `${money(lo)} – ${money(hi)}`;
}

function PriceCell({ record, canEdit = false }: { record: any; canEdit?: boolean }) {
  const vs: any[] = Array.isArray(record?.variations) ? record.variations : [];
  const hasDiscount = vs.some((v) => {
    const a = afterDiscount(v);
    const p = num(v?.price);
    return a !== null && p !== null && a < p;
  });
  const detail = (
    <div className="max-w-[90vw] overflow-x-auto">
      <table className="text-xs">
        <thead>
          <tr className="text-left text-text-secondary">
            <th className="pr-4 pb-1">Variation</th>
            <th className="pr-4 pb-1">Purchase</th>
            <th className="pr-4 pb-1">Selling</th>
            <th className="pb-1">After discount</th>
          </tr>
        </thead>
        <tbody>
          {vs.map((v) => (
            <tr key={v.id}>
              <td className="pr-4 py-0.5">{variationName(v)}</td>
              <td className="pr-4">
                {num(v.purchasePrice) !== null
                  ? money(num(v.purchasePrice)!)
                  : "—"}
              </td>
              <td className="pr-4">
                {num(v.price) !== null ? money(num(v.price)!) : "—"}
              </td>
              <td>
                {afterDiscount(v) !== null ? money(afterDiscount(v)!) : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  const summary = (
    <Popover
      content={detail}
      title="Price by variation"
      trigger={["hover", "click"]}
      placement="bottom"
    >
      <button
        type="button"
        className="cursor-pointer text-left text-sm"
        aria-label="Show price by variation"
      >
        <div className="text-text-secondary/80">
          Buy: {range(vs.map((v) => num(v.purchasePrice)))}
        </div>
        <div className="font-medium text-text-secondary">
          Sell: {range(vs.map((v) => num(v.price)))}
        </div>
        <div
          className={
            hasDiscount
              ? "font-medium text-badge-discount"
              : "text-text-secondary/80"
          }
        >
          After discount: {range(vs.map(afterDiscount))}
        </div>
      </button>
    </Popover>
  );
  // MINI PHASE 10: inline sell-price editing (only with the permissions the server requires).
  if (!canEdit || vs.length === 0) return summary;
  if (vs.length === 1) {
    const only = vs[0];
    return (
      <div className="space-y-1">{summary}<PriceEditModal productId={record.id} variation={only} variationLabel={variationName(only)} /></div>
    );
  }
  return (
    <div className="space-y-1">
      {summary}
      <Popover
        trigger={["click"]}
        placement="bottom"
        title="Edit sell price by variation"
        content={
          <div className="max-w-[90vw] space-y-2">
            {vs.map((v) => (
              <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="min-w-0 break-words">{variationName(v)}</span>
                <span className="flex items-center gap-2"><span className="font-medium">{num(v.price) !== null ? money(num(v.price)!) : "—"}</span><PriceEditModal productId={record.id} variation={v} variationLabel={variationName(v)} /></span>
              </div>
            ))}
          </div>
        }
      >
        <button type="button" className="cursor-pointer text-xs text-primary underline" aria-label="Edit prices by variation">
          Edit prices ({vs.length})
        </button>
      </Popover>
    </div>
  );
}

function StockCell({ record, canEdit = false }: { record: any; canEdit?: boolean }) {
  const vs: any[] = Array.isArray(record?.variations) ? record.variations : [];
  const total = vs.reduce((sum, v) => sum + variationStock(v), 0);
  const detail = (
    <table className="text-xs">
      <thead>
        <tr className="text-left text-text-secondary">
          <th className="pr-4 pb-1">Variation</th>
          <th className="pr-4 pb-1">Stock</th>
          <th className="pb-1">Status</th>
        </tr>
      </thead>
      <tbody>
        {vs.map((v) => {
          const q = variationStock(v);
          return (
            <tr key={v.id}>
              <td className="pr-4 py-0.5">{variationName(v)}</td>
              <td className="pr-4">{q}</td>
              <td>
                {q > 0 ? (
                  <Tag color="green" className="!m-0">
                    In stock
                  </Tag>
                ) : (
                  <Tag color="red" className="!m-0">
                    Out of stock
                  </Tag>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
  const summary = (
    <Popover
      content={detail}
      title="Stock by variation"
      trigger={["hover", "click"]}
      placement="bottom"
    >
      <button
        type="button"
        aria-label="Show stock by variation"
        className="cursor-pointer"
      >
        <span
          className={`rounded-full px-2 py-1 text-xs font-medium ${total > 0 ? "bg-tertiary/10 text-tertiary" : "bg-badge-discount/10 text-badge-discount"}`}
        >
          {total > 0 ? `${total} in stock` : "Out of stock"}
        </span>
      </button>
    </Popover>
  );
  // MINI PHASE 10: inline stock editing. The server applies it through the inventory ADJUSTMENT ledger workflow.
  if (!canEdit || vs.length === 0) return summary;
  if (vs.length === 1) {
    return (
      <InlineNumberEditor kind="stock" productId={record.id} variationId={vs[0].id} current={variationStock(vs[0])} label="stock" canEdit>
        {summary}
      </InlineNumberEditor>
    );
  }
  return (
    <div className="space-y-1">
      {summary}
      <Popover
        trigger={["click"]}
        placement="bottom"
        title="Edit stock by variation"
        content={
          <div className="max-w-[90vw] space-y-2">
            {vs.map((v) => (
              <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="min-w-0 break-words">{variationName(v)}</span>
                <InlineNumberEditor kind="stock" productId={record.id} variationId={v.id} current={variationStock(v)} label={`stock of ${variationName(v)}`} canEdit>
                  <span className="font-medium">{variationStock(v)}</span>
                </InlineNumberEditor>
              </div>
            ))}
          </div>
        }
      >
        <button type="button" className="cursor-pointer text-xs text-primary underline" aria-label="Edit stock by variation">
          Edit stock ({vs.length})
        </button>
      </Popover>
    </div>
  );
}

function SkuCell({ record }: { record: any }) {
  const vs: any[] = Array.isArray(record?.variations) ? record.variations : [];
  const mainSku = record?.sku || "N/A";

  // If there are variations with distinct SKUs, make it hoverable/clickable via Popover
  if (vs.length > 1) {
    const detail = (
      <div className="max-w-[90vw] overflow-x-auto">
        <table className="text-xs">
          <thead>
            <tr className="text-left text-text-secondary">
              <th className="pr-4 pb-1">Variation</th>
              <th className="pb-1">SKU</th>
            </tr>
          </thead>
          <tbody>
            {vs.map((v) => (
              <tr key={v.id}>
                <td className="pr-4 py-0.5">{variationName(v)}</td>
                <td className="break-all font-mono text-text-secondary/90">
                  {v.sku || "N/A"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );

    return (
      <Popover
        content={detail}
        title="SKU by variation"
        trigger={["hover", "click"]}
        placement="bottom"
      >
        <button
          type="button"
          aria-label="Show SKU by variation"
          className="cursor-pointer text-left text-xs font-mono break-all text-text-secondary/80 underline decoration-dotted underline-offset-4"
        >
          {mainSku}{" "}
          <span className="text-[10px] text-primary">({vs.length} SKUs)</span>
        </button>
      </Popover>
    );
  }

  return (
    <span className="break-all text-xs font-mono text-text-secondary/80">
      {mainSku}
    </span>
  );
}

function StateTags({ record }: { record: any }) {
  return (
    <div className="mt-1 flex flex-wrap gap-1">
      {!record.isActive && (
        <Tag color="red" className="!m-0">
          Inactive
        </Tag>
      )}
      {!record.isPublished && (
        <Tag color="orange" className="!m-0">
          Draft
        </Tag>
      )}
      {record.isNew && (
        <Tag color="blue" className="!m-0">
          New
        </Tag>
      )}
      {record.isFeatured && (
        <Tag color="purple" className="!m-0">
          Featured
        </Tag>
      )}
      {record.isBestSelling && (
        <Tag color="gold" className="!m-0">
          Best selling
        </Tag>
      )}
    </div>
  );
}

export default function ProductTable({
  dataSource,
  isLoading,
  pagination,
  selectedRowKeys,
  onSelectionChange,
  analytics,
}: ProductTableProps) {
  const router = useRouter();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;
  const { mutate: deleteProduct } = useDeleteProduct();
  // Dedicated JSON-only, per-field permission-checked PATCH /products/:id/flags endpoint.
  const { mutate: updateFlags, isPending: isUpdating } =
    useUpdateProductFlags();
  const { hasPermission, hasAllPermissions } = usePermissions();
  const canManageFlags = hasPermission("products.manage_flags");
  const canPublish = hasPermission("products.publish");
  const canManageBestSelling = hasPermission("products.manage_best_selling");
  const canUpdate = hasPermission("products.update");
  const canDelete = hasPermission("products.delete");
  // MINI PHASE 10: exactly the permission sets the server requires; without them no edit control is rendered.
  const canEditPrice = canInlineEdit("price", hasAllPermissions);
  const canEditStock = canInlineEdit("stock", hasAllPermissions);

  const editPath = (r: any) => `/admin/products/${r.id}`;
  const setFlag = (r: any, field: FlagField, value: boolean) =>
    updateFlags({ id: r.id, flags: { [field]: value } as any });

  // One Action menu per row; every label reflects the product's CURRENT state.
  const menuFor = (r: any): MenuProps["items"] => {
    const items: MenuProps["items"] = [
      {
        key: "view",
        label: "View on store",
        onClick: () => window.open(`/products/${r.slug}`, "_blank", "noopener"),
      },
    ];
    if (canManageFlags) {
      items.push({
        key: "active",
        label: r.isActive ? "Deactivate" : "Activate",
        disabled: isUpdating,
        onClick: () => setFlag(r, "isActive", !r.isActive),
      });
    }
    if (canPublish) {
      items.push({
        key: "publish",
        label: r.isPublished ? "Move to Draft" : "Publish",
        disabled: isUpdating,
        onClick: () => setFlag(r, "isPublished", !r.isPublished),
      });
    }
    if (canManageFlags) {
      items.push({
        key: "new",
        label: r.isNew ? "Remove from New" : "Mark as New",
        disabled: isUpdating,
        onClick: () => setFlag(r, "isNew", !r.isNew),
      });
      items.push({
        key: "featured",
        label: r.isFeatured ? "Remove from Featured" : "Mark as Featured",
        disabled: isUpdating,
        onClick: () => setFlag(r, "isFeatured", !r.isFeatured),
      });
    }
    if (canManageBestSelling) {
      items.push({
        key: "best",
        label: r.isBestSelling
          ? "Remove from Best Selling"
          : "Mark as Best Selling",
        disabled: isUpdating,
        onClick: () => setFlag(r, "isBestSelling", !r.isBestSelling),
      });
    }
    if (canUpdate || canDelete) items.push({ type: "divider" });
    if (canUpdate)
      items.push({
        key: "edit",
        label: "Edit",
        onClick: () => router.push(editPath(r)),
      });
    if (canDelete) {
      items.push({
        key: "delete",
        label: "Delete",
        danger: true,
        onClick: () =>
          Modal.confirm({
            title: `Delete "${r.name}"?`,
            content: "This cannot be undone.",
            okText: "Delete",
            okButtonProps: { danger: true },
            onOk: () => deleteProduct(r.id),
          }),
      });
    }
    return items;
  };

  const ActionButton = ({ record }: { record: any }) => (
    <Dropdown
      menu={{ items: menuFor(record) }}
      trigger={["click"]}
      placement="bottomRight"
    >
      <Button size="small" aria-haspopup="menu">
        Action <BiChevronDown />
      </Button>
    </Dropdown>
  );

  // Title opens the admin edit screen; "View on store" in the menu opens the public page.
  const Title = ({ record }: { record: any }) => (
    <div className="min-w-0">
      <button
        type="button"
        onClick={() => router.push(editPath(record))}
        className="max-w-64 break-words text-left font-medium text-text-secondary hover:text-primary hover:underline"
      >
        {record.name}
      </button>
      <StateTags record={record} />
    </div>
  );

  const Thumb = ({ src }: { src?: string }) => (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border-subtle bg-surface-muted">
      {src ? (
        <Image
          width={80}
          height={80}
          src={src}
          alt=""
          className="h-full w-full object-cover"
        />
      ) : null}
    </div>
  );

  const columns: any[] = [
    typeof SerialNo === "function"
      ? SerialNo(pagination.current ?? 1, pagination.pageSize ?? 10)
      : SerialNo,
    {
      title: "Picture",
      dataIndex: "thumbnail",
      key: "thumbnail",
      render: (t: string) => <Thumb src={t} />,
    },
    {
      title: "Name",
      key: "name",
      render: (_: any, r: any) => (
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0 max-w-[260px]">
            <Title record={r} />
            <div className="mt-0.5">
              <SkuCell record={r} />
            </div>
          </div>
          {analytics && (
            <ProductAnalyticsBadges status={analytics.status} metrics={analytics.byProduct[r.id]} />
          )}
        </div>
      ),
    },
    {
      title: "Category",
      dataIndex: ["category", "name"],
      key: "category",
      render: (t: string) => (
        <span className="text-text-secondary/80">{t || "N/A"}</span>
      ),
    },
    {
      title: "Price",
      key: "price",
      render: (_: any, r: any) => <PriceCell record={r} canEdit={canEditPrice} />,
    },
    {
      title: "Stock",
      key: "stock",
      render: (_: any, r: any) => <StockCell record={r} canEdit={canEditStock} />,
    },
    {
      title: "Shop",
      key: "stores",
      render: (_: any, record: any) => {
        const names = (record.stores ?? [])
          .map((ps: any) => ps.store?.name)
          .filter(Boolean);
        if (names.length === 0)
          return <span className="text-text-muted">—</span>;
        return (
          <div className="flex flex-wrap gap-1">
            {names.map((n: string) => (
              <Tag key={n}>{n}</Tag>
            ))}
          </div>
        );
      },
    },
    {
      title: "Action",
      key: "action",
      fixed: "right",
      render: (_: any, r: any) => <ActionButton record={r} />,
    },
  ];

  if (isLoading) return <FormAndTableLoader type="table" />;

  // Phones: one compact card per product, nothing hidden, Action always reachable.
  if (isMobile) {
    const selected = new Set(selectedRowKeys ?? []);
    return (
      <div className="space-y-2">
        {dataSource.map((r) => (
          <div
            key={r.id}
            className="rounded-lg border border-border-subtle bg-white p-3"
          >
            <div className="flex items-start gap-3">
              {onSelectionChange && (
                <Checkbox
                  checked={selected.has(r.id)}
                  onChange={(e) =>
                    onSelectionChange(
                      e.target.checked
                        ? [...selected, r.id]
                        : [...selected].filter((k) => k !== r.id),
                    )
                  }
                  aria-label={`Select ${r.name}`}
                />
              )}
              <Thumb src={r.thumbnail} />
              <div className="min-w-0 flex-1">
                <Title record={r} />
                <div className="mt-1 flex items-center gap-2 text-xs text-text-secondary/80">
                  <span>SKU:</span>
                  <SkuCell record={r} />
                  <span>· {r.category?.name || "No category"}</span>
                </div>
              </div>
              <ActionButton record={r} />
            </div>
            {analytics && (
              <div className="mt-3">
                <ProductAnalyticsBadges compact status={analytics.status} metrics={analytics.byProduct[r.id]} />
              </div>
            )}
            <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
              <PriceCell record={r} canEdit={canEditPrice} />
              <StockCell record={r} canEdit={canEditStock} />
            </div>
            {(r.stores ?? []).length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {(r.stores ?? []).map((ps: any) =>
                  ps.store?.name ? (
                    <Tag key={ps.store.id ?? ps.store.name}>
                      {ps.store.name}
                    </Tag>
                  ) : null,
                )}
              </div>
            )}
          </div>
        ))}
        {dataSource.length === 0 && (
          <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-text-secondary">
            No products found.
          </p>
        )}
        {(pagination.total ?? 0) > (pagination.pageSize ?? 10) && (
          <div className="flex justify-center pt-1">
            <Pagination
              size="small"
              current={pagination.current}
              pageSize={pagination.pageSize}
              total={pagination.total}
              showSizeChanger={false}
              onChange={(p, ps) => pagination.onChange?.(p, ps)}
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border-subtle">
      <Table
        columns={columns}
        dataSource={dataSource}
        rowKey="id"
        rowSelection={
          onSelectionChange
            ? {
                selectedRowKeys,
                onChange: (keys) => onSelectionChange(keys),
                preserveSelectedRowKeys: true,
                columnWidth: 44,
              }
            : undefined
        }
        loading={isLoading}
        pagination={pagination}
        className="border-0"
        rowClassName="hover:bg-surface-bg transition-colors duration-150"
        scroll={{ x: "max-content" }}
      />
    </div>
  );
}
