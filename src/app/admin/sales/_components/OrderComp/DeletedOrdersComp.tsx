/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Input, Popconfirm, Table, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import { UndoOutlined } from "@ant-design/icons";
import { useDeletedOrders, useRestoreOrder } from "@/hooks/useOrders";
import { useDebounce } from "@/hooks/useDebounce";
import { useOrderAccess } from "@/hooks/useOrderAccess";
import { usePermissions } from "@/hooks/usePermissions";
import BulkActionBar from "@/components/admin/bulk/BulkActionBar";
import BulkReviewModal from "@/components/admin/bulk/BulkReviewModal";
import {
  applySelection,
  BULK_MAX_ORDERS,
  describeScope,
} from "@/lib/bulkSelection";
import { bulkOrderRestore } from "@/services/bulkService";
import { notify } from "@/lib/notify";
import {
  canRestoreRow,
  canViewDeletedOrders,
  deletedByLabel,
  deletedOrdersParams,
} from "@/lib/deletedOrders";

const taka = (v: unknown) => `৳${Number(v).toLocaleString("en-BD")}`;

// Deleted Orders (trash). Deleted orders are soft-deleted: every row (items, payments, history, stock ledger) is kept.
// Restore needs the separate `orders.restore` permission (the button is hidden without it; the server enforces it).
// A restored order comes back with the status it had when it was deleted (Cancelled, or Pending for a third-party order) and
// stock is never touched. Bulk restore (11EG) reviews every order first and restores through the same single-order logic.
export default function DeletedOrdersComp() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const debounced = useDebounce(search, 400);
  const access = useOrderAccess();
  const { canRestore, isLoading: accessLoading } = access;
  const canViewDeleted = canViewDeletedOrders(access);
  const restore = useRestoreOrder();
  const queryClient = useQueryClient();
  const { hasPermission } = usePermissions();
  // bulk restore needs BOTH keys (the server requires them too)
  const canBulkRestore = canRestore && hasPermission("orders.bulk_update");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [reviewing, setReviewing] = useState(false);
  const { data, isLoading, isFetching, isError, error, refetch } =
    useDeletedOrders(deletedOrdersParams(page, pageSize, debounced), {
      enabled: accessLoading || canViewDeleted,
    });

  if (!accessLoading && !canViewDeleted) {
    return (
      <div className="admin-card p-4 sm:p-6">
        <Alert
          type="warning"
          showIcon
          title="You don't have permission to view deleted orders."
          description="Ask a Super Admin to grant the “orders.restore” or “orders.delete” permission to your role."
        />
      </div>
    );
  }

  const payload = (data as any)?.data ?? data;
  const rows: any[] = payload?.data ?? [];
  const meta = payload?.meta;

  const columns: ColumnsType<any> = [
    {
      title: "Order",
      dataIndex: "orderNumber",
      key: "orderNumber",
      render: (v: string) => <b>{v}</b>,
    },
    {
      title: "Customer",
      key: "customer",
      render: (_: unknown, r: any) => (
        <div>
          <div>{r.customerName}</div>
          <div className="text-xs text-text-muted">{r.customerPhone}</div>
        </div>
      ),
    },
    {
      title: "Total",
      dataIndex: "total",
      key: "total",
      align: "right",
      render: (v: unknown) => taka(v),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (v: string) => <Tag>{v}</Tag>,
    },
    {
      title: "Deleted",
      key: "deletedAt",
      render: (_: unknown, r: any) =>
        r.deletedAt ? new Date(r.deletedAt).toLocaleString() : "—",
    },
    {
      title: "Deleted by",
      key: "deletedBy",
      render: (_: unknown, r: any) => deletedByLabel(r),
    },
    {
      title: "Reason",
      dataIndex: "deleteReason",
      key: "deleteReason",
      render: (v: string | null) => v || "—",
    },
    {
      title: "",
      key: "actions",
      align: "right",
      render: (_: unknown, r: any) =>
        canRestoreRow(r, canRestore) ? (
          <Popconfirm
            title="Restore this order?"
            description="It returns with the status it had when deleted. Stock is not changed."
            okText="Restore"
            onConfirm={() => restore.mutate(r.id)}
          >
            <Button
              size="small"
              icon={<UndoOutlined />}
              loading={restore.isPending && restore.variables === r.id}
            >
              Restore
            </Button>
          </Popconfirm>
        ) : null,
    },
  ];

  return (
    <div className="admin-card p-4 sm:p-6">
      <Alert
        type="info"
        showIcon
        className="mb-3"
        title="Deleted orders are kept with their items, payments and history. Restoring one brings it back with the status it had; stock is never changed."
      />
      {!canRestore && !accessLoading && (
        <Alert
          type="warning"
          showIcon
          className="mb-3"
          title="You can view deleted orders but not restore them (needs the “orders.restore” permission)."
        />
      )}
      <Input
        allowClear
        className="mb-3 max-w-sm"
        placeholder="Search deleted orders…"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
        }}
      />
      {isError && (
        <div className="mb-3 text-sm">
          {(error as any)?.response?.status === 403
            ? "You don't have permission to view deleted orders."
            : "Could not load deleted orders."}{" "}
          <button className="underline" onClick={() => refetch()}>
            Retry
          </button>
        </div>
      )}
      {canBulkRestore ? (
        <BulkActionBar
          noun="order"
          selectedCount={selectedIds.length}
          scopeText={describeScope({
            selected: selectedIds.length,
            pageRows: rows.length,
            filteredTotal: meta?.total,
            noun: "order",
          })}
          onClear={() => setSelectedIds([])}
          actions={[
            {
              key: "restore",
              label: "Restore selected…",
              onClick: () => setReviewing(true),
            },
          ]}
        />
      ) : null}
      <Table
        rowKey="id"
        size="small"
        columns={columns}
        dataSource={rows}
        rowSelection={
          canBulkRestore
            ? {
                selectedRowKeys: selectedIds,
                preserveSelectedRowKeys: true,
                onChange: (keys) => {
                  const { keys: next, refused } = applySelection(
                    keys.map(String),
                    BULK_MAX_ORDERS,
                  );
                  if (refused)
                    return notify.warning(
                      `You can select at most ${BULK_MAX_ORDERS} orders for one bulk action.`,
                    );
                  setSelectedIds(next);
                },
                getCheckboxProps: (r: any) => ({
                  title: `Select deleted order ${r.orderNumber}`,
                }),
              }
            : undefined
        }
        loading={isLoading || isFetching}
        scroll={{ x: "max-content" }}
        pagination={{
          current: page,
          pageSize,
          total: meta?.total ?? 0,
          showSizeChanger: true,
          onChange: (p, size) => {
            setPage(size !== pageSize ? 1 : p);
            setPageSize(size);
          },
        }}
        locale={{ emptyText: "No deleted orders" }}
      />

      {reviewing && (
        <BulkReviewModal
          open
          noun="order"
          title={`Restore — ${selectedIds.length} order${selectedIds.length === 1 ? "" : "s"}`}
          description="Each order returns to the live order list with the status it had when it was deleted. Stock is not changed. Orders that are not deleted any more are skipped."
          confirmLabel="Restore orders"
          doneVerb="restored"
          previewVerb="will be restored"
          preview={() => bulkOrderRestore(selectedIds, true)}
          apply={async () => {
            const r = await bulkOrderRestore(selectedIds, false);
            queryClient.invalidateQueries({ queryKey: ["orders"] });
            return r;
          }}
          onClose={(applied) => {
            setReviewing(false);
            if (applied) {
              setSelectedIds([]);
              refetch();
            }
          }}
        />
      )}
    </div>
  );
}
