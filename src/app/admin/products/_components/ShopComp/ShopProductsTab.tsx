/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";
import { apiErrorBody, apiErrorMessage } from "@/lib/apiError";
import Link from "next/link";
import { Alert, Button, Input, Modal, Popconfirm, Table, Tag } from "antd";
import { PlusOutlined, SearchOutlined } from "@ant-design/icons";
import ProductPickerField from "@/components/admin/ProductPickerField";
import {
  ShopDetail,
  apiMessage,
  useAddShopProducts,
  useRemoveShopProducts,
  useShopProducts,
} from "@/hooks/useShopEcosystem";
import { usePermissions } from "@/hooks/usePermissions";

const PAGE_SIZE = 10;

// Products assigned to this Shop. Adding a product whose category/brand the
// shop doesn't carry yet is refused by the backend; the admin can then choose
// to add it together with its category/brand ("auto-associate").
export default function ShopProductsTab({ shop }: { shop: ShopDetail }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [mismatch, setMismatch] = useState<{ ids: string[]; message: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { hasPermission } = usePermissions();
  const canEdit = hasPermission("stores.update");

  useEffect(() => {
    const t = setTimeout(() => (setDebounced(search.trim()), setPage(1)), 350);
    return () => clearTimeout(t);
  }, [search]);

  const { data, isLoading } = useShopProducts(shop.id, { page, limit: PAGE_SIZE, search: debounced || undefined });
  const payload = data?.data ?? data;
  const rows: any[] = payload?.data ?? [];
  const total: number = payload?.meta?.total ?? rows.length;

  const add = useAddShopProducts(shop.id);
  const remove = useRemoveShopProducts(shop.id);

  const submitAdd = (ids: string[], autoAssociate = false) => {
    setError(null);
    add.mutate(
      { productIds: ids, autoAssociate },
      {
        onSuccess: () => {
          setAddOpen(false);
          setPicked([]);
          setMismatch(null);
        },
        onError: (e: any) => {
          // The structured 409 body sits under data.message (see lib/apiError).
          const body = apiErrorBody(e);
          if (e?.response?.status === 409 && body?.canAutoAssociate) {
            setMismatch({ ids, message: apiErrorMessage(e, "Some products need the shop's category/brand links.") });
          } else {
            setError(apiMessage(e, "Failed to add products"));
          }
        },
      },
    );
  };

  const columns = [
    {
      title: "Product",
      key: "name",
      render: (_: unknown, r: any) => (
        <div className="flex items-center gap-3">
          {r.thumbnail ? (
            <img src={r.thumbnail} alt="" className="h-10 w-10 rounded border border-border-subtle object-cover" />
          ) : (
            <div className="h-10 w-10 rounded bg-surface-muted" />
          )}
          <Link href={`/admin/products/${r.slug}`} className="font-medium text-text-secondary hover:text-primary">
            {r.name}
          </Link>
        </div>
      ),
    },
    {
      title: "Category",
      key: "cat",
      render: (_: unknown, r: any) => r.category?.name ?? "—",
    },
    { title: "Brand", key: "brand", render: (_: unknown, r: any) => r.brand?.name ?? "—" },
    {
      title: "Status",
      key: "status",
      width: 110,
      render: (_: unknown, r: any) =>
        r.isActive && r.isPublished ? <Tag color="green">Live</Tag> : <Tag>Hidden</Tag>,
    },
    ...(canEdit
      ? [
          {
            title: "",
            key: "action",
            width: 110,
            render: (_: unknown, r: any) => (
              <Popconfirm
                title="Remove from this shop?"
                description="The product itself is not deleted."
                okText="Remove"
                okButtonProps={{ danger: true }}
                onConfirm={() => remove.mutate([r.id])}
              >
                <Button size="small" danger>
                  Remove
                </Button>
              </Popconfirm>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Search this shop's products…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-72"
        />
        {canEdit && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setAddOpen(true)}>
            Add products
          </Button>
        )}
      </div>

      <Table
        columns={columns as any}
        dataSource={rows}
        rowKey="id"
        loading={isLoading}
        size="small"
        pagination={{ current: page, pageSize: PAGE_SIZE, total, onChange: setPage, showSizeChanger: false }}
        locale={{ emptyText: "No products in this shop yet." }}
      />

      <Modal
        open={addOpen}
        title={`Add products to ${shop.name}`}
        width={760}
        okText={`Add ${picked.length || ""} product${picked.length === 1 ? "" : "s"}`}
        okButtonProps={{ disabled: picked.length === 0 }}
        confirmLoading={add.isPending && !mismatch}
        onOk={() => submitAdd(picked)}
        onCancel={() => {
          setAddOpen(false);
          setError(null);
        }}
        destroyOnHidden
      >
        {error && <Alert className="mb-3" type="error" showIcon title={error} />}
        <ProductPickerField value={picked} onChange={setPicked} />
      </Modal>

      <Modal
        open={!!mismatch}
        title="Category or brand not in this shop yet"
        okText="Add and link category/brand"
        confirmLoading={add.isPending}
        onOk={() => mismatch && submitAdd(mismatch.ids, true)}
        onCancel={() => setMismatch(null)}
      >
        <p className="text-sm text-text-secondary">{mismatch?.message}</p>
        <p className="mt-2 text-sm text-text-secondary/70">
          You can add the products anyway: their categories and brands will also be linked to{" "}
          <b>{shop.name}</b>.
        </p>
      </Modal>
    </div>
  );
}
