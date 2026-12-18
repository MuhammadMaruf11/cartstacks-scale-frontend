/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Input, Table, Tag } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import { useProducts } from "@/hooks/useProducts";

const PAGE_SIZE = 8;

// Read-only list of products that use a given Brand or Category — shown on
// the brand/category admin screens ("relevant products").
export default function RelatedProductsTable({
  filter,
}: {
  filter: { brandId?: string; categoryId?: string };
}) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const t = setTimeout(() => (setDebounced(search.trim()), setPage(1)), 350);
    return () => clearTimeout(t);
  }, [search]);

  const { data, isLoading } = useProducts({
    ...filter,
    page,
    limit: PAGE_SIZE,
    search: debounced || undefined,
  });
  const payload = data?.data ?? data;
  const rows: any[] = payload?.data ?? (Array.isArray(payload) ? payload : []);
  const total: number = payload?.meta?.total ?? rows.length;

  return (
    <div className="space-y-3">
      <Input
        allowClear
        prefix={<SearchOutlined />}
        placeholder="Search products…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-72"
      />
      <Table
        size="small"
        rowKey="id"
        loading={isLoading}
        dataSource={rows}
        pagination={{ current: page, pageSize: PAGE_SIZE, total, onChange: setPage, showSizeChanger: false }}
        locale={{ emptyText: "No products yet." }}
        columns={[
          {
            title: "Product",
            key: "name",
            render: (_: unknown, r: any) => (
              <div className="flex items-center gap-3">
                {r.thumbnail ? (
                  <img src={r.thumbnail} alt="" className="h-9 w-9 rounded border border-border-subtle object-cover" />
                ) : (
                  <div className="h-9 w-9 rounded bg-surface-muted" />
                )}
                <Link href={`/admin/products/${r.slug}`} className="font-medium text-text-secondary hover:text-primary">
                  {r.name}
                </Link>
              </div>
            ),
          },
          {
            title: "Status",
            key: "status",
            width: 100,
            render: (_: unknown, r: any) =>
              r.isActive !== false && r.isPublished !== false ? <Tag color="green">Live</Tag> : <Tag>Hidden</Tag>,
          },
        ]}
      />
    </div>
  );
}
