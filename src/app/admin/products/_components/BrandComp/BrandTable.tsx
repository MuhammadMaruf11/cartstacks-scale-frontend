/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Alert, Button, Input, Popconfirm, Select, Table, Tag, Tooltip } from "antd";
import { PlusOutlined, SearchOutlined, SettingOutlined } from "@ant-design/icons";
import { useBrands, useDeleteBrand, useUpdateBrand, Brand, BrandListParams } from "@/hooks/useBrands";
import { usePermissions } from "@/hooks/usePermissions";
import { apiErrorMessage } from "@/lib/apiError";
import { safeImageSrc } from "@/lib/slug";

const PAGE_SIZE = 10;

const SORTS: { label: string; value: NonNullable<BrandListParams["sortBy"]> }[] = [
  { label: "Name (A–Z)", value: "name" },
  { label: "Newest", value: "newest" },
  { label: "Oldest", value: "oldest" },
  { label: "Recently updated", value: "updated" },
  { label: "Most products", value: "products" },
  { label: "Most shops", value: "shops" },
];

// Brand list: server-side search / status filter / sorting / pagination, real
// product & shop counts. "Deactivate" never deletes the brand or its products.
export default function BrandTable() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [status, setStatus] = useState<boolean | undefined>();
  const [sortBy, setSortBy] = useState<NonNullable<BrandListParams["sortBy"]>>("name");
  const { hasPermission } = usePermissions();
  const canCreate = hasPermission("brands.create");
  const canUpdate = hasPermission("brands.update");
  const { mutate: deleteBrand, isPending: deleting, variables: deletingId } = useDeleteBrand();
  const { mutate: updateBrand, isPending: updating, variables: updatingVars } = useUpdateBrand();

  useEffect(() => {
    const t = setTimeout(() => (setDebounced(search.trim()), setPage(1)), 350);
    return () => clearTimeout(t);
  }, [search]);

  const { data, isLoading, isFetching, isError, error, refetch } = useBrands({
    page,
    limit: PAGE_SIZE,
    search: debounced || undefined,
    sortBy,
    ...(status !== undefined ? { isActive: status } : {}),
  });
  const payload = data?.data ?? data;
  const brands: Brand[] = payload?.data ?? [];
  const total: number = payload?.meta?.total ?? brands.length;
  const filtered = !!debounced || status !== undefined;

  const columns = [
    {
      title: "Brand",
      key: "name",
      render: (_: unknown, r: Brand) => {
        const logo = safeImageSrc(r.logo);
        return (
          <div className="flex items-center gap-3">
            {logo ? (
              <img src={logo} alt="" className="h-10 w-10 rounded border border-border-subtle object-contain" />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded bg-surface-muted text-text-muted">
                {r.name.charAt(0)}
              </div>
            )}
            <div>
              <Link href={`/admin/products/brands/${r.id}`} className="font-medium text-text-secondary hover:text-primary">
                {r.name}
              </Link>
              <div className="text-xs text-text-muted">/{r.slug}</div>
            </div>
          </div>
        );
      },
    },
    { title: "Products", key: "p", width: 90, render: (_: unknown, r: Brand) => r._count?.products ?? 0 },
    { title: "Shops", key: "s", width: 80, render: (_: unknown, r: Brand) => r._count?.stores ?? 0 },
    {
      title: "Status",
      key: "status",
      width: 170,
      render: (_: unknown, r: Brand) => (
        <div className="flex flex-wrap gap-1">
          <Tag color={r.isActive ? "green" : "default"}>{r.isActive ? "Active" : "Inactive"}</Tag>
          {r.isActive && (r._count?.stores ?? 0) === 0 && (
            <Tooltip title="A brand page is only public while an active shop carries the brand.">
              <Tag color="orange">No shop</Tag>
            </Tooltip>
          )}
        </div>
      ),
    },
    {
      title: "Action",
      key: "action",
      width: 220,
      render: (_: unknown, r: Brand) => (
        <div className="flex gap-2">
          <Link href={`/admin/products/brands/${r.id}`}>
            <Button size="small" icon={<SettingOutlined />}>
              Manage
            </Button>
          </Link>
          {canUpdate &&
            (r.isActive ? (
              <Popconfirm
                title="Deactivate this brand?"
                description={`Hidden from the storefront and its filters. The ${r._count?.products ?? 0} product(s) keep their brand, and you can re-activate it any time.`}
                okText="Deactivate"
                okButtonProps={{ danger: true }}
                onConfirm={() => deleteBrand(r.id)}
              >
                <Button size="small" danger loading={deleting && deletingId === r.id}>
                  Deactivate
                </Button>
              </Popconfirm>
            ) : (
              <Button
                size="small"
                loading={updating && updatingVars?.id === r.id}
                onClick={() => updateBrand({ id: r.id, payload: { isActive: true } })}
              >
                Activate
              </Button>
            ))}
        </div>
      ),
    },
  ];

  return (
    <div className="admin-card">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-3">
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Search name or slug…"
            aria-label="Search brands"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-64"
          />
          <Select
            allowClear
            placeholder="Status"
            aria-label="Filter by status"
            className="w-36"
            value={status}
            onChange={(v) => (setStatus(v), setPage(1))}
            options={[
              { label: "Active", value: true },
              { label: "Inactive", value: false },
            ]}
          />
          <Select
            aria-label="Sort brands"
            className="w-44"
            value={sortBy}
            onChange={(v) => (setSortBy(v), setPage(1))}
            options={SORTS}
          />
        </div>
        {canCreate && (
          <Link href="/admin/products/brands/create">
            <Button type="primary" icon={<PlusOutlined />}>
              Add brand
            </Button>
          </Link>
        )}
      </div>
      {isError && (
        <Alert
          className="mb-4"
          type="error"
          showIcon
          title={apiErrorMessage(error, "Could not load brands")}
          action={
            <Button size="small" onClick={() => refetch()}>
              Retry
            </Button>
          }
        />
      )}
      <div className="overflow-x-auto rounded-lg border border-border-subtle">
        <Table
          columns={columns as any}
          dataSource={brands}
          rowKey="id"
          loading={isLoading || isFetching}
          pagination={{ current: page, pageSize: PAGE_SIZE, total, onChange: setPage, showSizeChanger: false }}
          locale={{
            emptyText: isError
              ? "Brands could not be loaded."
              : filtered
                ? "No brands match your search or filters."
                : "No brands yet. Create the first one.",
          }}
        />
      </div>
    </div>
  );
}
