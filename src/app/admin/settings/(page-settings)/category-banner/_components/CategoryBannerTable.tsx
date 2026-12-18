/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Table, Tag } from "antd";
import Image from "next/image";
import TableActionBtn from "@/app/admin/_components/common/TableActionBtn";
import { useCategoryBanners, useDeleteCategoryBanner } from "@/hooks/useCategoryBanners";

export default function CategoryBannerTable() {
  const { data, isLoading } = useCategoryBanners({ page: 1, limit: 50 });
  const { mutate: deleteCategoryBanner } = useDeleteCategoryBanner();

  const categoryBanners = data?.data?.data ?? data?.data ?? [];

  const columns = [
    {
      title: "Image",
      dataIndex: "image",
      key: "image",
      render: (img: string) => (
        <div className="relative w-20 h-12 rounded-lg overflow-hidden border border-border-subtle">
          <Image src={img} alt="Category Banner" fill className="object-cover" />
        </div>
      ),
    },
    {
      title: "Category",
      dataIndex: "category",
      key: "category",
      render: (category: any) => (
        <span className="font-semibold text-text-secondary">{category?.name ?? "—"}</span>
      ),
    },
    {
      title: "Status",
      dataIndex: "isActive",
      key: "isActive",
      render: (isActive: boolean) => (
        <Tag color={isActive ? "green" : "default"}>{isActive ? "ACTIVE" : "INACTIVE"}</Tag>
      ),
    },
    {
      title: "Action",
      key: "action",
      render: (_: any, record: any) => (
        <TableActionBtn
          id={record.id}
          editPath={`/admin/settings/category-banner/${record.id}`}
          onDelete={() => deleteCategoryBanner(record.id)}
        />
      ),
    },
  ];

  return (
    <Table
      dataSource={categoryBanners}
      columns={columns}
      loading={isLoading}
      rowKey="id"
      className="admin-card overflow-hidden"
    />
  );
}
