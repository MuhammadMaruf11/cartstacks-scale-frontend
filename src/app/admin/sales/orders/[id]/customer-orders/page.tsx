/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Suspense, use } from "react";
import {
  Alert,
  Button,
  DatePicker,
  Input,
  Select,
  Segmented,
  Skeleton,
  Table,
  Tag,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  ArrowLeftOutlined,
  ReloadOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCustomerOrders } from "@/hooks/useOrders";
import { useOrderAccess } from "@/hooks/useOrderAccess";
import { orderViewHref } from "@/lib/orderActions";
import { apiErrorMessage, apiErrorStatus } from "@/lib/apiError";
import {
  EMPTY_HISTORY_FILTERS,
  HISTORY_PAGE_SIZES,
  buildHistoryParams,
  deliveryOutcome,
  failedDeliveryNote,
  hasActiveFilters,
  historyQueryString,
  identityExplanation,
  matchedByLabel,
  orderCountLabel,
  parseHistoryQuery,
  truncationNote,
  type CustomerHistoryFilters,
  type CustomerHistoryRow,
} from "@/lib/customerOrderHistory";
import {
  LABEL_TO_STATUS,
  PAYMENT_STATUS_LABEL,
  PAYMENT_TAG_COLOR,
  STATUS_TAG_COLOR,
  STATUS_TO_LABEL,
  getStatusDisplayLabel,
} from "../../../_components/types/orderStatusMap";

const taka = (v: number) => `৳ ${Number(v).toLocaleString("en-BD")}`;

// Customer Order History: every order of ONE customer, opened from "N Orders" in Customer Information on the Order Details page.
// Who the customer is (registered account / phone number, never the name) and which orders may be shown (live orders only, the
// same as All Orders) is decided by the server; this page only collects filters and shows the result. It uses the same
// building blocks as All Orders: header, filter bar, status / payment tags, paged table.
function CustomerOrdersView({ id }: { id: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const { canView, isLoading: accessLoading } = useOrderAccess();

  // filters + page live in the URL: Back from an order returns to the same filtered page, and the view can be bookmarked
  const { filters, page, pageSize } = parseHistoryQuery((k) => search.get(k));
  const params = buildHistoryParams(filters, page, pageSize);
  const q = useCustomerOrders(id, params, {
    enabled: !accessLoading && canView,
  });

  const go = (
    next: CustomerHistoryFilters,
    nextPage: number,
    nextSize: number,
  ) => {
    const qs = historyQueryString(next, nextPage, nextSize);
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };
  // any filter change goes back to page 1: a narrower filter could otherwise land on a page that no longer exists
  const patch = (p: Partial<CustomerHistoryFilters>) =>
    go({ ...filters, ...p }, 1, pageSize);

  if (!accessLoading && !canView) {
    return (
      <div className="admin-card">
        <Alert
          type="warning"
          showIcon
          title="You don't have permission to view orders."
          description="Ask a Super Admin to grant the “orders.view” permission to your role."
        />
      </div>
    );
  }

  const rawRes = q.data as any;
  const payload =
    rawRes?.data &&
    typeof rawRes.data === "object" &&
    !Array.isArray(rawRes.data)
      ? rawRes.data
      : rawRes;
  const summary = payload?.summary ?? rawRes?.summary;
  const rows: CustomerHistoryRow[] = Array.isArray(payload?.data)
    ? payload.data
    : Array.isArray(payload)
      ? payload
      : [];
  const meta = payload?.meta ?? rawRes?.meta;
  const t = summary?.totals;
  const notFound = q.isError && apiErrorStatus(q.error) === 404;

  const columns: ColumnsType<CustomerHistoryRow> = [
    {
      title: "Order ID",
      dataIndex: "orderNumber",
      key: "orderNumber",
      width: 190,
      sorter: true,
      sortOrder:
        filters.sortBy === "orderNumber"
          ? filters.sortOrder === "asc"
            ? "ascend"
            : "descend"
          : null,
      render: (n: string, r) => (
        <span className="whitespace-nowrap">
          <Link
            href={orderViewHref(r)}
            className="font-medium underline-offset-2 hover:underline"
            aria-label={`Open order ${n}`}
          >
            {n}
          </Link>
          {r.isCurrentOrder && (
            <Tag className="ml-2" color="blue">
              This order
            </Tag>
          )}
        </span>
      ),
    },
    {
      title: "Date",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 130,
      sorter: true,
      sortOrder:
        filters.sortBy === "createdAt"
          ? filters.sortOrder === "asc"
            ? "ascend"
            : "descend"
          : null,
      render: (d: string) => dayjs(d).format("DD MMM YYYY"),
    },
    {
      title: "Amount",
      dataIndex: "total",
      key: "total",
      width: 120,
      align: "right",
      sorter: true,
      sortOrder:
        filters.sortBy === "total"
          ? filters.sortOrder === "asc"
            ? "ascend"
            : "descend"
          : null,
      render: (v: number) => taka(v),
    },
    {
      title: "Payment",
      dataIndex: "paymentStatus",
      key: "paymentStatus",
      width: 130,
      render: (s: string) => (
        <Tag color={PAYMENT_TAG_COLOR[s] ?? "default"}>
          {PAYMENT_STATUS_LABEL[s] ?? s}
        </Tag>
      ),
    },
    {
      title: "Order / Delivery status",
      dataIndex: "status",
      key: "status",
      width: 210,
      sorter: true,
      sortOrder:
        filters.sortBy === "status"
          ? filters.sortOrder === "asc"
            ? "ascend"
            : "descend"
          : null,
      render: (status: string, r) => {
        const label = STATUS_TO_LABEL[status] ?? status.toLowerCase();
        const outcome = deliveryOutcome(status);
        const note = failedDeliveryNote(status, r.failedDeliveryStatus);
        return (
          <div className="leading-tight">
            {/* Delivered and Failed Delivery are spelled out and bold so they stand out in a long history */}
            <Tag
              color={STATUS_TAG_COLOR[label] ?? "default"}
              className={outcome ? "font-semibold" : undefined}
            >
              {getStatusDisplayLabel(label)}
            </Tag>
            {note && <div className="mt-1 text-xs text-text-muted">{note}</div>}
          </div>
        );
      },
    },
    {
      title: "Phone used",
      dataIndex: "customerPhone",
      key: "customerPhone",
      width: 190,
      render: (p: string, r) => (
        <span className="whitespace-nowrap">
          {p}
          {!r.samePhoneAsCurrent && (
            <Tag
              className="ml-2"
              color="gold"
              title="Placed with a different phone number than this order"
            >
              Other number
            </Tag>
          )}
        </span>
      ),
    },
    {
      title: "Platform",
      key: "platform",
      width: 150,
      render: (_, r) => (
        <Tag>
          {r.identity?.platformName || r.importSource || r.sourceName || "—"}
        </Tag>
      ),
    },
    {
      title: "Matched by",
      dataIndex: "matchedBy",
      key: "matchedBy",
      width: 140,
      render: (m: string) => (
        <span className="text-text-muted">{matchedByLabel(m)}</span>
      ),
    },
  ];

  const statusOptions = Object.keys(LABEL_TO_STATUS).map((label) => ({
    value: LABEL_TO_STATUS[label],
    label: getStatusDisplayLabel(STATUS_TO_LABEL[LABEL_TO_STATUS[label]]),
  }));

  // quick filter for the two outcomes the business looks at most; anything else is the Status select
  const quick =
    filters.status === "COMPLETED"
      ? "COMPLETED"
      : filters.status === "FAILED_DELIVERY"
        ? "FAILED_DELIVERY"
        : filters.status
          ? "OTHER"
          : "ALL";

  return (
    <div className="space-y-6">
      <div className="admin-page-header">
        <div className="min-w-0 flex-1">
          <h1 className="admin-page-title">Customer Order History</h1>
          <p className="admin-page-desc">
            {summary ? (
              <>
                <span className="font-medium">{summary.customer.name}</span> ·{" "}
                {summary.customer.phone} ·{" "}
                {summary.customer.registered ? "Registered customer" : "Guest"}
              </>
            ) : (
              "All orders of this customer."
            )}
          </p>
          {summary && (
            <p className="admin-page-desc mt-1">
              {identityExplanation(summary.identity)}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={orderViewHref({ id })}>
            <Button icon={<ArrowLeftOutlined />}>Back to order</Button>
          </Link>
          <Link href="/admin/sales/orders">
            <Button>All orders</Button>
          </Link>
        </div>
      </div>

      {notFound && (
        <Alert
          type="warning"
          showIcon
          title="Order not found"
          description="This order no longer exists or is not visible (deleted or offloaded orders are not listed)."
        />
      )}
      {q.isError && !notFound && (
        <Alert
          type="error"
          showIcon
          title={apiErrorMessage(
            q.error,
            "Could not load the customer's orders",
          )}
          action={
            <Button size="small" onClick={() => q.refetch()}>
              Retry
            </Button>
          }
        />
      )}
      {summary?.truncated && (
        <Alert
          type="warning"
          showIcon
          title="Very large history"
          description={`${truncationNote(summary)}. The totals above are exact and cover every order of this customer; only the table is limited to the most recent orders.`}
        />
      )}

      {/* Customer-wide totals (not affected by the filters below). Clicking Delivered / Failed Delivery filters the list. */}
      <div
        className="grid grid-cols-2 gap-3 md:grid-cols-5"
        aria-label="Customer order totals"
      >
        {[
          {
            key: "all",
            label: "Total orders",
            value: t?.orders,
            onClick: () => patch({ status: undefined }),
          },
          {
            key: "delivered",
            label: "Delivered",
            value: t?.delivered,
            tone: "text-green-600",
            onClick: () => patch({ status: "COMPLETED" }),
          },
          {
            key: "failed",
            label: "Failed delivery",
            value: t?.failedDelivery,
            tone: "text-pink-600",
            onClick: () => patch({ status: "FAILED_DELIVERY" }),
          },
          {
            key: "cancelled",
            label: "Cancelled",
            value: t?.cancelled,
            onClick: () => patch({ status: "CANCELLED" }),
          },
          { key: "progress", label: "In progress", value: t?.inProgress },
        ].map((c) => (
          <button
            key={c.key}
            type="button"
            disabled={!c.onClick}
            onClick={c.onClick}
            className="admin-card text-left disabled:cursor-default"
            aria-label={`${c.label}: ${c.value ?? "loading"}`}
          >
            <div className="text-xs text-text-muted">{c.label}</div>
            <div className={`text-2xl font-semibold ${c.tone ?? ""}`}>
              {q.isLoading ? (
                <Skeleton.Input active size="small" />
              ) : (
                (c.value ?? 0)
              )}
            </div>
          </button>
        ))}
      </div>

      <div className="admin-card">
        <div className="mb-4">
          <Segmented
            value={quick}
            onChange={(v) =>
              patch({
                status:
                  v === "ALL"
                    ? undefined
                    : v === "OTHER"
                      ? filters.status
                      : (v as string),
              })
            }
            options={[
              { label: "All orders", value: "ALL" },
              { label: "Delivered", value: "COMPLETED" },
              { label: "Failed delivery", value: "FAILED_DELIVERY" },
              ...(quick === "OTHER"
                ? [{ label: "Other status", value: "OTHER" }]
                : []),
            ]}
          />
        </div>

        <div className="bg-surface-bg p-4 rounded-xl border border-border-subtle mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-center">
          <Input
            placeholder="Order ID or platform"
            aria-label="Search by order ID"
            prefix={<SearchOutlined className="text-text-muted" />}
            value={filters.search}
            onChange={(e) => patch({ search: e.target.value })}
            allowClear
          />
          <Select
            placeholder="All statuses"
            aria-label="Filter by order status"
            allowClear
            value={filters.status}
            onChange={(v) => patch({ status: v })}
            options={statusOptions}
          />
          <Select
            placeholder="Payment status"
            aria-label="Filter by payment status"
            allowClear
            value={filters.paymentStatus}
            onChange={(v) => patch({ paymentStatus: v })}
            options={Object.entries(PAYMENT_STATUS_LABEL).map(
              ([value, label]) => ({ value, label }),
            )}
          />
          <Select
            placeholder="Matched by"
            aria-label="Filter by how the order was matched to the customer"
            allowClear
            value={filters.match}
            onChange={(v) => patch({ match: v })}
            options={[
              { value: "account", label: "Registered account" },
              { value: "phone", label: "Phone number" },
            ]}
          />
          <DatePicker
            placeholder="From date"
            className="w-full"
            value={filters.dateFrom ? dayjs(filters.dateFrom) : null}
            onChange={(_, s) => patch({ dateFrom: (s as string) || undefined })}
          />
          <DatePicker
            placeholder="To date"
            className="w-full"
            value={filters.dateTo ? dayjs(filters.dateTo) : null}
            onChange={(_, s) => patch({ dateTo: (s as string) || undefined })}
          />
          <Button
            onClick={() => go({ ...EMPTY_HISTORY_FILTERS }, 1, pageSize)}
            icon={<ReloadOutlined />}
            className="w-full lg:col-start-4"
            disabled={
              !hasActiveFilters(filters) &&
              filters.sortBy === "createdAt" &&
              filters.sortOrder === "desc"
            }
          >
            Reset filters
          </Button>
        </div>

        <Table<CustomerHistoryRow>
          columns={columns}
          dataSource={rows}
          rowKey="id"
          loading={q.isFetching}
          // Delivered / Failed Delivery rows get a coloured edge so they are easy to pick out (inset shadow on the first cell:
          // a border on <tr> does not render in antd's separated-border table)
          rowClassName={(r) => {
            const o = deliveryOutcome(r.status);
            return o === "DELIVERED"
              ? "[&>td:first-child]:shadow-[inset_4px_0_0_0_#22c55e]"
              : o === "FAILED_DELIVERY"
                ? "[&>td:first-child]:shadow-[inset_4px_0_0_0_#ec4899]"
                : "";
          }}
          pagination={{
            current: meta?.page ?? page,
            pageSize: meta?.limit ?? pageSize,
            total: meta?.total ?? 0,
            showSizeChanger: true,
            pageSizeOptions: [...HISTORY_PAGE_SIZES],
            showTotal: (total, range) =>
              total
                ? `${range[0]}–${range[1]} of ${orderCountLabel(total)}`
                : "",
            onChange: (p, s) => go(filters, s !== pageSize ? 1 : p, s),
          }}
          scroll={{ x: 1100 }}
          locale={{
            emptyText: (
              <span className="text-text-muted">
                {hasActiveFilters(filters)
                  ? "No orders of this customer match these filters. Reset the filters to see them all."
                  : "No orders to show."}
              </span>
            ),
          }}
          onChange={(_p, _f, sorter: any, extra: any) => {
            if (extra?.action !== "sort") return;
            const s = Array.isArray(sorter) ? sorter[0] : sorter;
            if (!s?.order)
              return go(
                { ...filters, sortBy: "createdAt", sortOrder: "desc" },
                1,
                pageSize,
              );
            const key = [
              "createdAt",
              "total",
              "orderNumber",
              "status",
            ].includes(s.columnKey)
              ? s.columnKey
              : "createdAt";
            go(
              {
                ...filters,
                sortBy: key,
                sortOrder: s.order === "ascend" ? "asc" : "desc",
              },
              1,
              pageSize,
            );
          }}
        />
      </div>
    </div>
  );
}

export default function CustomerOrdersPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <Suspense
      fallback={
        <div className="admin-card">
          <Skeleton active paragraph={{ rows: 8 }} />
        </div>
      }
    >
      <CustomerOrdersView id={id} />
    </Suspense>
  );
}
