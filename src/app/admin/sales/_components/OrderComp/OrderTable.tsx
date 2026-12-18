"use client";

import { Table, Tag, Button, Dropdown } from "antd";
import type { MenuProps } from "antd";
import type { ColumnsType } from "antd/es/table";
import { DeleteOutlined, DollarOutlined, DownloadOutlined, EditOutlined, EyeOutlined, MoreOutlined, SwapOutlined } from "@ant-design/icons";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type React from "react";
import dayjs from "dayjs";
import OrderStatusModal from "./OrderStatusModal";
import DeleteOrderModal from "./DeleteOrderModal";
import { exportOrdersCsv } from "@/services/bulkService";
import { apiErrorMessage } from "@/lib/apiError";
import { notify } from "@/lib/notify";
import { useOrderAccess } from "@/hooks/useOrderAccess";
import { orderEditHref, orderViewHref, rowActions } from "@/lib/orderActions";
import { SOURCE_TAG_COLOR, safeExternalUrl, sourceDisplayName } from "../types/orderSource";
import {
  STATUS_TAG_COLOR,
  STATUS_TO_LABEL,
  PAYMENT_TAG_COLOR,
  PAYMENT_STATUS_LABEL,
  getStatusDisplayLabel,
} from "../types/orderStatusMap";

export interface OrderRow {
  id: string;
  orderNumber: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  itemsCount: number;
  subtotal: number;
  deliveryCharge: number;
  total: number;
  paymentStatus: string;
  paymentMethod?: string | null;
  createdByAdmin?: boolean;
  // Third-party import: set only for orders created by the bulk import (never for website / manual orders).
  importSource?: string | null;
  externalOrderId?: string | null;
  sourcePlatform?: string | null;
  sourceName?: string | null;
  sourceUrl?: string | null;
  // Delete eligibility inputs (the server re-checks): imported orders are never deletable, deleted ones are not listed.
  creationChannel?: string | null;
  deletedAt?: string | null;
  status: string;
}

interface OrderTableProps {
  data: OrderRow[];
  loading?: boolean;
  total?: number;
  page?: number;
  pageSize?: number;
  onPageChange?: (page: number, pageSize: number) => void;
  sort?: { sortBy: string; sortOrder: "asc" | "desc" };
  onSortChange?: (s: { sortBy: "createdAt" | "total" | "orderNumber" | "status"; sortOrder: "asc" | "desc" }) => void;
  // P7 bulk selection. Omit both for the original, selection-free table.
  selectedRowKeys?: React.Key[];
  onSelectionChange?: (keys: React.Key[]) => void;
  // Rows that can never take part in a bulk action get a disabled checkbox.
  isRowSelectable?: (row: OrderRow) => boolean;
  // Called after an order was deleted from a row (the order lists are already refreshed by the delete hook).
  onOrderDeleted?: () => void;
}

const OrderTable = ({ data, loading, total, page, pageSize, onPageChange, sort, onSortChange, selectedRowKeys, onSelectionChange, isRowSelectable, onOrderDeleted }: OrderTableProps) => {
  const router = useRouter();
  const access = useOrderAccess();
  const [selectedOrder, setSelectedOrder] = useState<OrderRow | null>(null);
  const [statusMode, setStatusMode] = useState<"status" | "payment">("status");
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<OrderRow | null>(null);

  const columns: ColumnsType<OrderRow> = [
    {
      title: "Date",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 120,
      sorter: true,
      sortOrder: sort?.sortBy === "createdAt" ? (sort.sortOrder === "asc" ? "ascend" : "descend") : null,
      render: (d: string) => dayjs(d).format("DD MMM YYYY"),
    },
    {
      title: "Order No",
      dataIndex: "orderNumber",
      key: "orderNumber",
      width: 190,
      render: (n: string, r) => (
        <span>
          {n}
          {r.createdByAdmin && (
            <Tag className="ml-2" color="gold">
              Admin
            </Tag>
          )}
        </span>
      ),
    },
    {
      title: "Platform",
      key: "platform",
      width: 190,
      render: (_, r) => {
        const link = safeExternalUrl(r.sourceUrl);
        return (
          <span>
            {r.importSource ? (
              <Tag color="cyan" title={r.externalOrderId ? `External order ID: ${r.externalOrderId}` : undefined}>
                Imported · {r.importSource}
              </Tag>
            ) : (
              <Tag color={r.sourcePlatform ? SOURCE_TAG_COLOR[r.sourcePlatform] : "default"}>
                {sourceDisplayName(r)}
              </Tag>
            )}
            {link && (
              <a href={link} target="_blank" rel="noopener noreferrer nofollow" className="text-xs underline">
                link
              </a>
            )}
          </span>
        );
      },
    },
    {
      title: "Platform order ID",
      dataIndex: "externalOrderId",
      key: "externalOrderId",
      width: 150,
      render: (v: string | null) => v || <span className="text-text-muted">—</span>,
    },
    { title: "Customer", dataIndex: "customerName", key: "customerName", width: 140 },
    { title: "Phone No", dataIndex: "customerPhone", key: "customerPhone", width: 140 },
    { title: "Items", dataIndex: "itemsCount", key: "itemsCount", width: 80 },
    {
      title: "Total",
      dataIndex: "total",
      key: "total",
      width: 110,
      sorter: true,
      sortOrder: sort?.sortBy === "total" ? (sort.sortOrder === "asc" ? "ascend" : "descend") : null,
      render: (v: number) => `৳ ${v.toLocaleString("en-BD")}`,
    },
    {
      title: "Payment",
      dataIndex: "paymentStatus",
      key: "paymentStatus",
      width: 190,
      render: (status: string, r) => (
        <span className="whitespace-nowrap">
          {r.paymentMethod?.toLowerCase() === "cod" && <Tag>COD</Tag>}
          <Tag color={PAYMENT_TAG_COLOR[status] ?? "default"}>
            {PAYMENT_STATUS_LABEL[status] ?? status}
          </Tag>
        </span>
      ),
    },
    {
      title: "Order Status",
      dataIndex: "status",
      key: "status",
      width: 150,
      render: (status: string) => {
        const label = STATUS_TO_LABEL[status] ?? status.toLowerCase();
        return <Tag color={STATUS_TAG_COLOR[label] ?? "default"}>{getStatusDisplayLabel(label)}</Tag>;
      },
    },
    {
      title: "Actions",
      key: "action",
      width: 270,
      fixed: "right",
      render: (_, record) => {
        // Only what this order's state and the user's permissions allow is shown (the server re-checks every one).
        const act = rowActions(record, access);
        const more: NonNullable<MenuProps["items"]> = [];
        if (act.exportCsv) {
          more.push({
            key: "export",
            icon: <DownloadOutlined />,
            label: "Export as CSV",
            disabled: exportingId === record.id,
            onClick: async () => {
              setExportingId(record.id);
              try {
                const r = await exportOrdersCsv({ ids: [record.id] });
                notify.success(`Exported order ${record.orderNumber}${r.skipped ? " (skipped: deleted or not found)" : ""}.`);
              } catch (e) {
                notify.error(apiErrorMessage(e, "Could not export the order"));
              } finally {
                setExportingId(null);
              }
            },
          });
        }
        return (
          <div className="flex gap-1">
            {act.view && (
              <Button variant="filled" color="blue" icon={<EyeOutlined />} title="View order" aria-label={`View order ${record.orderNumber}`} onClick={() => router.push(orderViewHref(record))} />
            )}
            {act.edit && (
              <Button variant="filled" color="green" icon={<EditOutlined />} title="Edit order" aria-label={`Edit order ${record.orderNumber}`} onClick={() => router.push(orderEditHref(record))} />
            )}
            {act.updateStatus && (
              <Button
                variant="filled"
                color="orange"
                icon={<SwapOutlined />}
                title="Update status"
                aria-label={`Update status of order ${record.orderNumber}`}
                onClick={() => { setStatusMode("status"); setSelectedOrder(record); }}
              />
            )}
            {act.updatePayment && (
              <Button
                variant="filled"
                color="purple"
                icon={<DollarOutlined />}
                title="Update payment"
                aria-label={`Update payment of order ${record.orderNumber}`}
                onClick={() => { setStatusMode("payment"); setSelectedOrder(record); }}
              />
            )}
            {/* Delete: orders.delete + the same state rule as the server (website: Cancelled; third-party: Cancelled or unpaid Pending). */}
            {act.delete && (
              <Button
                variant="filled"
                color="red"
                icon={<DeleteOutlined />}
                title="Delete order"
                aria-label={`Delete order ${record.orderNumber}`}
                onClick={() => setDeleteTarget(record)}
              />
            )}
            {more.length > 0 && (
              <Dropdown menu={{ items: more }} trigger={["click"]} placement="bottomRight">
                <Button variant="filled" icon={<MoreOutlined />} title="More actions" aria-label={`More actions for order ${record.orderNumber}`} />
              </Dropdown>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <Table
        columns={columns}
        dataSource={data}
        loading={loading}
        pagination={{
          current: page,
          pageSize,
          total,
          onChange: onPageChange,
          showSizeChanger: true,
          pageSizeOptions: [10, 20, 50, 100],
        }}
        rowKey="id"
        rowSelection={
          onSelectionChange
            ? {
                selectedRowKeys,
                onChange: (keys) => onSelectionChange(keys),
                preserveSelectedRowKeys: true,
                columnWidth: 44,
                getCheckboxProps: (row: OrderRow) => ({
                  disabled: isRowSelectable ? !isRowSelectable(row) : false,
                  // announced by screen readers on the disabled box
                  "aria-label": isRowSelectable && !isRowSelectable(row)
                    ? `Order ${row.orderNumber} cannot be selected`
                    : `Select order ${row.orderNumber}`,
                }),
              }
            : undefined
        }
        scroll={{ x: 1550 }}
        locale={{ emptyText: <span className="text-text-muted">No orders match these filters. Clear the filters, or use “Create Order” to add one.</span> }}
        onChange={(_p, _f, sorter: any, extra: any) => {
          // Pagination has its own handler above; only react to sorting here.
          if (extra?.action !== "sort") return;
          const s = Array.isArray(sorter) ? sorter[0] : sorter;
          if (!s?.order) {
            onSortChange?.({ sortBy: "createdAt", sortOrder: "desc" });
          } else {
            onSortChange?.({
              sortBy: s.columnKey === "total" ? "total" : "createdAt",
              sortOrder: s.order === "ascend" ? "asc" : "desc",
            });
          }
        }}
      />
      <OrderStatusModal
        mode={statusMode}
        order={selectedOrder}
        open={!!selectedOrder}
        onClose={() => setSelectedOrder(null)}
      />
      <DeleteOrderModal
        order={deleteTarget}
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDeleted={onOrderDeleted}
      />
    </div>
  );
};

export default OrderTable;
