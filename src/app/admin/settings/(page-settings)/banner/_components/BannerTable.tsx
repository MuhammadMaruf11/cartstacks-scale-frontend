/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React from "react";
import { Table, Image, Tag } from "antd";
import TableActionBtn from "@/app/admin/_components/common/TableActionBtn";
import { useBanners, useDeleteBanner } from "@/hooks/useBanners";

export default function BannerTable() {
  const { data, isLoading } = useBanners({ page: 1, limit: 50 });
  const { mutate: deleteBanner } = useDeleteBanner();

  const banners = data?.data?.data ?? data?.data ?? [];

  const columns = [
    {
      title: "Banner Title",
      dataIndex: "title",
      key: "title",
      render: (text: string) => <span className="font-semibold text-text-secondary">{text || "—"}</span>,
    },
    {
      title: "Image",
      dataIndex: "image",
      key: "image",
      render: (img: string) => (
        <Image
          src={img}
          alt="Banner"
          width={60}
          height={45}
          className="object-cover rounded-md border border-border-subtle"
        />
      ),
    },
    {
      title: "Status",
      dataIndex: "isActive",
      key: "isActive",
      render: (isActive: boolean) => (
        <Tag color={isActive ? "green" : "default"} className="uppercase font-medium px-2.5 py-0.5">
          {isActive ? "active" : "inactive"}
        </Tag>
      ),
    },
    {
      title: "Created Date",
      dataIndex: "createdAt",
      key: "createdAt",
      render: (date: string) => (
        <span className="text-text-secondary/70 text-xs">{date ? new Date(date).toLocaleDateString() : "—"}</span>
      ),
    },
    {
      title: "Action",
      key: "action",
      width: 120,
      align: "center" as const,
      render: (_: string, record: any) => (
        <TableActionBtn
          id={record.id}
          editPath={`/admin/settings/banner/${record.id}`}
          onDelete={() => deleteBanner(record.id)}
        />
      ),
    },
  ];

  return (
    <div className="admin-card overflow-hidden">
      <Table dataSource={banners} columns={columns} loading={isLoading} rowKey="id" pagination={{ pageSize: 5 }} />
    </div>
  );
}
