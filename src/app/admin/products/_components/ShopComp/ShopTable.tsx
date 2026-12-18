/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Alert, Button, Input, Popconfirm, Select, Switch, Table, Tag } from "antd";
import { PlusOutlined, SearchOutlined, SettingOutlined } from "@ant-design/icons";
import { useShopsList, ShopDetail } from "@/hooks/useShopEcosystem";
import { useUpdateStore } from "@/hooks/useStores";
import { usePermissions } from "@/hooks/usePermissions";
import { apiErrorMessage } from "@/lib/apiError";
import { safeImageSrc } from "@/lib/slug";

const PAGE_SIZE = 10;

const SORTS = [
  { label: "Display order", value: "manual" },
  { label: "Name (A–Z)", value: "name" },
  { label: "Newest", value: "newest" },
  { label: "Oldest", value: "oldest" },
  { label: "Recently updated", value: "updated" },
  { label: "Most products", value: "products" },
] as const;

// SHOP ECOSYSTEM — Shop list: server-side search + pagination + status, with
// REAL counts (products / categories / brands) from the database.
export default function ShopTable() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [status, setStatus] = useState<boolean | undefined>();
  const [sortBy, setSortBy] = useState<(typeof SORTS)[number]["value"]>("manual");
  const { hasPermission } = usePermissions();
  const canCreate = hasPermission("stores.create");
  const canUpdate = hasPermission("stores.update");
  const { mutate: updateStore, isPending: toggling, variables: toggleVars } = useUpdateStore();

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const { data, isLoading, isFetching, isError, error, refetch } = useShopsList({
    page,
    limit: PAGE_SIZE,
    search: debounced || undefined,
    isActive: status,
    sortBy,
  });
  const payload = data?.data ?? data;
  const shops: ShopDetail[] = payload?.data ?? [];
  const total: number = payload?.meta?.total ?? shops.length;
  const filtered = !!debounced || status !== undefined;

  const columns = [
    {
      title: "Shop",
      key: "name",
      render: (_: unknown, r: ShopDetail) => (
        <div className="flex items-center gap-3">
          {safeImageSrc(r.logo) ? (
            <img src={safeImageSrc(r.logo)} alt="" className="h-10 w-10 rounded border border-border-subtle object-cover" />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded bg-surface-muted text-text-muted">
              {r.name.charAt(0)}
            </div>
          )}
          <div>
            <Link href={`/admin/products/stores/${r.id}`} className="font-medium text-text-secondary hover:text-primary">
              {r.name}
            </Link>
            <div className="text-xs text-text-muted">/shops/{r.slug}</div>
          </div>
        </div>
      ),
    },
    { title: "Products", key: "p", width: 90, render: (_: unknown, r: ShopDetail) => r._count?.products ?? 0 },
    { title: "Categories", key: "c", width: 150, render: (_: unknown, r: ShopDetail) => (
        <span title="linked categories — a linked parent also covers everything below it">
          {r._count?.categories ?? 0}
          <span className="text-xs text-text-muted"> (covers {r.coveredCategoryCount ?? 0})</span>
        </span>
      ),
    },
    { title: "Brands", key: "b", width: 80, render: (_: unknown, r: ShopDetail) => r._count?.brands ?? 0 },
    {
      title: "Visibility",
      key: "status",
      width: 150,
      render: (_: unknown, r: ShopDetail) => (
        <div className="flex items-center gap-2">
          <Tag color={r.isActive ? "green" : "default"} className="m-0">
            {r.isActive ? "Public" : "Hidden"}
          </Tag>
          {canUpdate && (
            <Popconfirm
              title={r.isActive ? "Hide this shop from the storefront?" : "Show this shop on the storefront?"}
              description={r.isActive ? "Its products stay in the catalog and keep their shop links. Brands only carried by hidden shops lose their public page." : undefined}
              onConfirm={() => updateStore({ id: r.id, payload: { isActive: !r.isActive } })}
            >
              <Switch size="small" checked={r.isActive} loading={toggling && toggleVars?.id === r.id} aria-label={r.isActive ? "Hide shop" : "Show shop"} />
            </Popconfirm>
          )}
        </div>
      ),
    },
    {
      title: "Action",
      key: "action",
      width: 120,
      render: (_: unknown, r: ShopDetail) => (
        <Link href={`/admin/products/stores/${r.id}`}>
          <Button size="small" icon={<SettingOutlined />}>
            Manage
          </Button>
        </Link>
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
            aria-label="Search shops"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-64"
          />
          <Select
            aria-label="Sort shops"
            className="w-44"
            value={sortBy}
            onChange={(v) => {
              setSortBy(v);
              setPage(1);
            }}
            options={SORTS as unknown as { label: string; value: string }[]}
          />
          <Select
            allowClear
            placeholder="Visibility"
            aria-label="Filter by visibility"
            className="w-36"
            value={status}
            onChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
            options={[
              { label: "Public", value: true },
              { label: "Hidden", value: false },
            ]}
          />
        </div>
        {canCreate && (
          <Link href="/admin/products/stores/create">
            <Button type="primary" icon={<PlusOutlined />}>
              Add shop
            </Button>
          </Link>
        )}
      </div>
      {isError && (
        <Alert
          className="mb-4"
          type="error"
          showIcon
          title={apiErrorMessage(error, "Could not load shops")}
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
          dataSource={shops}
          rowKey="id"
          loading={isLoading || isFetching}
          pagination={{ current: page, pageSize: PAGE_SIZE, total, onChange: setPage, showSizeChanger: false }}
          locale={{
            emptyText: isError
              ? "Shops could not be loaded."
              : filtered
                ? "No shops match your search or filters."
                : "No shops yet. Create the first one.",
          }}
        />
      </div>
    </div>
  );
}
