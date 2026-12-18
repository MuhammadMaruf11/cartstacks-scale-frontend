/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useEffect, useState } from "react";
import { Alert, Button, Input, Popconfirm, Segmented, Select, Table, Tag, Tooltip } from "antd";
import { useRouter } from "next/navigation";
import { BiEdit, BiTrash, BiShow, BiHide } from "react-icons/bi";
import { useCoupons, useDeleteCoupon, useUpdateCoupon } from "@/hooks/useCoupons";
import { GENERATED_DELETE_BLOCKED, STATUS_COLOR, apiErrorMessage, canDeleteCoupon, listViewState, type CouponStatus } from "./couponAdmin";

type Source = "all" | "generated" | "manual";
const PAGE_SIZE = 20;

export default function CouponTable() {
  const router = useRouter();
  const [source, setSource] = useState<Source>("all");
  const [status, setStatus] = useState<CouponStatus | undefined>();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  // Debounce the search box; every filter change returns to page 1.
  useEffect(() => {
    const t = setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { data, isLoading, isFetching, isError, error, refetch } = useCoupons({
    page,
    limit: PAGE_SIZE,
    source: source === "all" ? undefined : source,
    status,
    search: search || undefined,
  });
  const { mutate: deleteCoupon } = useDeleteCoupon();
  const { mutate: updateCoupon, isPending: isToggling } = useUpdateCoupon();

  const body = data?.data ?? data;
  const coupons: any[] = body?.data ?? (Array.isArray(body) ? body : []);
  const total: number = body?.meta?.total ?? coupons.length;
  const viewState = listViewState({ isLoading, isError, rowCount: coupons.length });
  const filtersActive = source !== "all" || !!status || !!search;

  const columns = [
    {
      title: "Coupon Code",
      key: "code",
      render: (_: any, r: any) => (
        <div className="flex flex-col gap-1">
          <span className="font-bold text-text-secondary tracking-wide uppercase break-all">{r.code}</span>
          {r.isGenerated ? <Tag color="gold" className="w-fit m-0">System-generated</Tag> : <Tag className="w-fit m-0">Manual</Tag>}
        </div>
      ),
    },
    {
      title: "Customer",
      key: "owner",
      render: (_: any, r: any) =>
        r.isGenerated ? (
          <div className="text-xs leading-5 text-text-secondary">
            {r.ownerName && <div className="font-medium">{r.ownerName}</div>}
            <div>{r.ownerPhoneMasked ?? "—"}</div>
            {r.sourceOrderNumber && <div className="text-text-secondary/60">Order {r.sourceOrderNumber}</div>}
          </div>
        ) : (
          <span className="text-text-secondary/50">—</span>
        ),
    },
    {
      title: "Discount",
      key: "discount",
      render: (_: any, r: any) => (
        <Tag color="geekblue">
          {r.discountType === "PERCENTAGE" ? `${Number(r.discountValue)}%` : `৳${Number(r.discountValue)}`}
          {r.discountScope === "DELIVERY" ? " delivery" : ""}
        </Tag>
      ),
    },
    {
      title: "Min. Order",
      dataIndex: "minOrderValue",
      key: "minOrderValue",
      render: (v: number) => (v ? `৳${Number(v)}` : "—"),
    },
    {
      title: "Validity",
      key: "validity",
      render: (_: any, r: any) => (
        <span className="text-text-secondary/70 text-xs whitespace-nowrap">
          {r.startsAt ? new Date(r.startsAt).toLocaleDateString() : "—"} to{" "}
          {r.expiresAt ? new Date(r.expiresAt).toLocaleDateString() : "—"}
        </span>
      ),
    },
    {
      title: "Usage",
      key: "usage",
      render: (_: any, r: any) => <Tag color="cyan">{r.usedCount} / {r.maxUses ?? "∞"}</Tag>,
    },
    {
      title: "Status",
      key: "status",
      render: (_: any, r: any) => <Tag color={STATUS_COLOR[r.status as CouponStatus] ?? "default"}>{r.status}</Tag>,
    },
    {
      title: "Actions",
      key: "actions",
      render: (_: any, r: any) => (
        <div className="flex items-center gap-2">
          <Tooltip title="Details / edit">
            <Button variant="filled" color="blue" onClick={() => router.push(`/admin/settings/coupon/${r.id}`)}>
              <BiEdit />
            </Button>
          </Tooltip>
          <Tooltip title={r.isActive ? "Disable" : "Enable"}>
            <Button
              size="small"
              loading={isToggling}
              icon={r.isActive ? <BiHide /> : <BiShow />}
              onClick={() => updateCoupon({ id: r.id, data: { isActive: !r.isActive } })}
            />
          </Tooltip>
          {canDeleteCoupon(r) ? (
            <Popconfirm
              title="Delete this coupon?"
              onConfirm={() => deleteCoupon(r.id)}
              okText="Delete"
              okButtonProps={{ danger: true }}
              cancelText="Cancel"
            >
              <Button variant="filled" color="red" size="small" icon={<BiTrash />} aria-label={`Delete ${r.code}`} />
            </Popconfirm>
          ) : (
            <Tooltip title={GENERATED_DELETE_BLOCKED}>
              <span>
                <Button variant="filled" color="red" size="small" icon={<BiTrash />} disabled aria-label={`${r.code} cannot be deleted; disable it instead`} />
              </span>
            </Tooltip>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
        <Segmented
          value={source}
          onChange={(v) => { setSource(v as Source); setPage(1); }}
          options={[
            { label: "All", value: "all" },
            { label: "Generated", value: "generated" },
            { label: "Manual", value: "manual" },
          ]}
        />
        <Select
          allowClear
          placeholder="Status"
          value={status}
          onChange={(v) => { setStatus(v); setPage(1); }}
          className="w-full md:w-40"
          options={(["ACTIVE", "USED", "EXPIRED", "UPCOMING", "INACTIVE"] as CouponStatus[]).map((s) => ({ value: s, label: s }))}
        />
        <Input.Search
          allowClear
          placeholder="Search code, order no., customer or phone"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          className="w-full md:w-80"
        />
      </div>

      {isError && (
        <Alert
          type="error"
          showIcon
          title={viewState === "error" ? "Could not load coupons." : "Could not refresh coupons; showing the last loaded list."}
          description={apiErrorMessage(error, "Check your connection and try again.")}
          action={<Button size="small" onClick={() => refetch()}>Retry</Button>}
        />
      )}

      {viewState === "loading" && <div role="status" aria-live="polite" className="sr-only">Loading coupons…</div>}

      {viewState !== "error" && (
        <Table
          dataSource={coupons}
          columns={columns}
          loading={isLoading || isFetching}
          rowKey="id"
          scroll={{ x: 980 }}
          locale={{ emptyText: filtersActive ? "No coupons match these filters." : "No coupons yet. Click “Add New Coupon” to create one." }}
          pagination={{ current: page, pageSize: PAGE_SIZE, total, showSizeChanger: false, onChange: setPage }}
          className="border border-border-subtle rounded-xl overflow-hidden"
        />
      )}
    </div>
  );
}
