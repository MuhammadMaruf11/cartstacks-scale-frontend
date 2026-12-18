/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import Link from "next/link";
import { Button, Image, Popconfirm, Table, Tag, Tooltip } from "antd";
import { DeleteOutlined, EditOutlined, PlusOutlined } from "@ant-design/icons";
import FormAndTableLoader from "@/app/admin/_components/ui/GlobalLoader";
import { useDeleteCategory } from "@/hooks/useCategories";
import { CategoryNode } from "@/lib/categoryTree";

interface Row extends Omit<CategoryNode, "children"> {
  children?: Row[];
}

// antd shows an expand arrow for ANY array — including an empty one — so leaf
// nodes must not carry a `children` key at all.
const toRows = (nodes: CategoryNode[]): Row[] =>
  nodes.map((n) => ({
    ...n,
    children: n.children?.length ? toRows(n.children) : undefined,
  }));

// UNLIMITED CATEGORY TREE — one nested table for every level. Expanding a row
// reveals its children, whatever the depth; "Add child" pre-selects the row as
// the parent of a new category.
export default function CategoryTable({
  tree,
  isLoading,
  expandedKeys,
  onExpandedChange,
}: {
  tree: CategoryNode[];
  isLoading: boolean;
  expandedKeys: string[];
  onExpandedChange: (keys: string[]) => void;
}) {
  const { mutate: deleteCategory } = useDeleteCategory();

  const columns = [
    {
      title: "Category",
      key: "name",
      render: (_: unknown, r: Row) => (
        <div className="flex items-center gap-3">
          {r.image ? (
            <Image
              src={r.image}
              alt=""
              width={36}
              height={36}
              className="rounded-md border border-border-subtle object-cover"
            />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-md border border-border-subtle bg-surface-muted text-[10px] text-text-muted">
              N/A
            </div>
          )}
          <div>
            <Link
              href={`/admin/products/categories/${r.id}`}
              className="font-medium text-text-secondary hover:text-primary"
            >
              {r.name}
            </Link>
            <div className="text-xs text-text-muted">{r.slug}</div>
          </div>
        </div>
      ),
    },
    {
      title: "Products",
      key: "products",
      width: 110,
      render: (_: unknown, r: Row) => (
        <Tooltip title={`${r.productCount ?? 0} directly in this category`}>
          <span>{r.totalProducts ?? 0}</span>
        </Tooltip>
      ),
    },
    {
      title: "Below",
      key: "descendants",
      width: 90,
      render: (_: unknown, r: Row) => r.descendantCount ?? 0,
    },
    {
      title: "Status",
      key: "isActive",
      width: 100,
      render: (_: unknown, r: Row) => (
        <Tag color={r.isActive ? "green" : "default"}>{r.isActive ? "Active" : "Inactive"}</Tag>
      ),
    },
    {
      title: "Action",
      key: "action",
      width: 250,
      render: (_: unknown, r: Row) => (
        <div className="flex gap-2">
          <Link href={`/admin/products/categories/create?parentId=${r.id}`}>
            <Button size="small" icon={<PlusOutlined />}>
              Add child
            </Button>
          </Link>
          <Link href={`/admin/products/categories/${r.id}`}>
            <Button size="small" icon={<EditOutlined />}>
              Edit
            </Button>
          </Link>
          <Popconfirm
            title={`Delete “${r.name}”?`}
            description={
              (r.descendantCount ?? 0) > 0
                ? `This also deletes its ${r.descendantCount} sub-categories (all levels). Products in them are kept but lose their category.`
                : (r.productCount ?? 0) > 0
                  ? `${r.productCount} product(s) are kept but lose their category.`
                  : "This cannot be undone."
            }
            okText="Delete"
            okButtonProps={{ danger: true }}
            onConfirm={() => deleteCategory(r.id)}
          >
            <Button size="small" danger icon={<DeleteOutlined />} aria-label={`Delete ${r.name}`} />
          </Popconfirm>
        </div>
      ),
    },
  ];

  if (isLoading) return <FormAndTableLoader />;

  return (
    <div className="rounded-lg border border-border-subtle">
      <Table<Row>
        columns={columns as any}
        dataSource={toRows(tree)}
        rowKey="id"
        pagination={false}
        expandable={{
          expandedRowKeys: expandedKeys,
          onExpandedRowsChange: (keys) => onExpandedChange(keys.map(String)),
          indentSize: 24,
        }}
        locale={{ emptyText: "No categories found." }}
        rowClassName="hover:bg-surface-bg transition-colors duration-150"
      />
    </div>
  );
}
