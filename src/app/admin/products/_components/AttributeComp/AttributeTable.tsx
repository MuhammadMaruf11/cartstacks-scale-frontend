/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState } from "react";
import TableActionBtn from "@/app/admin/_components/common/TableActionBtn";
import { Switch, Table, Tag } from "antd";
import {
  useAttributes,
  useDeleteAttribute,
  useUpdateAttribute,
} from "@/hooks/useAttributes";
import { AttributeDef, INPUT_TYPE_BY_KEY } from "@/lib/attributeEngine";
import { AttributeFilterState } from "./AttributeFilters";

const PAGE_SIZE = 10;

// স্পেশাল কালার (Multicolor/Random) বা নরমাল কালারের স্টাইল নির্ধারণ করার ফাংশন
const getColorStyle = (label?: string | null, colorHex?: string | null) => {
  const name = label?.toLowerCase().trim();

  if (name === "multicolor") {
    return {
      background:
        "linear-gradient(135deg, red, orange, yellow, green, blue, indigo, violet)",
    };
  }

  if (name === "random") {
    return {
      background:
        "repeating-linear-gradient(45deg, #ccc, #ccc 2px, #fff 2px, #fff 6px)",
    };
  }

  return { backgroundColor: colorHex || "#000000" };
};

const AttributeTable = ({ filters }: { filters: AttributeFilterState }) => {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useAttributes({
    page,
    limit: PAGE_SIZE,
    ...filters,
  });
  const { mutate: deleteAttribute } = useDeleteAttribute();
  const { mutate: updateAttribute, isPending: toggling } = useUpdateAttribute();

  const payload = data?.data ?? data;
  const attributes: AttributeDef[] = payload?.data ?? [];
  const total: number = payload?.meta?.total ?? attributes.length;

  const columns = [
    {
      title: "Attribute",
      key: "name",
      render: (_: unknown, r: AttributeDef) => (
        <div>
          <div className="font-medium text-text-secondary">{r.name}</div>
          <div className="text-xs text-text-muted">{r.code}</div>
        </div>
      ),
    },
    {
      title: "Group",
      key: "group",
      render: (_: unknown, r: AttributeDef) => r.attributeCategory?.name ?? "—",
    },
    {
      title: "Input",
      key: "inputType",
      render: (_: unknown, r: AttributeDef) =>
        INPUT_TYPE_BY_KEY[r.inputType]?.label ?? r.inputType,
    },
    {
      title: "Usage",
      key: "usage",
      render: (_: unknown, r: AttributeDef) => (
        <Tag color={r.usage === "VARIATION" ? "purple" : "default"}>
          {r.usage === "VARIATION" ? "Variation" : "Specification"}
        </Tag>
      ),
    },
    {
      title: "Options",
      key: "options",
      render: (_: unknown, r: AttributeDef) => {
        if (!r.options?.length)
          return <span className="text-text-muted">—</span>;
        return (
          <div className="flex max-w-xs flex-wrap gap-1">
            {r.options.slice(0, 4).map((o) => {
              const isColorType =
                (o.colorHex !== undefined && o.colorHex !== null) ||
                [
                  "black",
                  "white",
                  "red",
                  "blue",
                  "green",
                  "multicolor",
                  "random",
                ].includes(o.label?.toLowerCase() || "");

              return (
                <Tag key={o.id} className="m-0 flex items-center gap-1">
                  {isColorType && (
                    <span
                      className="inline-block h-2.5 w-2.5 me-0.5 rounded-full border border-border-subtle"
                      style={getColorStyle(o.label, o.colorHex)}
                    />
                  )}
                  {o.label}
                </Tag>
              );
            })}
            {r.options.length > 4 && (
              <Tag className="m-0">+{r.options.length - 4}</Tag>
            )}
          </div>
        );
      },
    },
    {
      title: "Products",
      key: "used",
      width: 90,
      render: (_: unknown, r: AttributeDef) => r._count?.productLinks ?? 0,
    },
    {
      title: "Active",
      key: "isActive",
      width: 80,
      render: (_: unknown, r: AttributeDef) => (
        <Switch
          size="small"
          checked={r.isActive}
          loading={toggling}
          onChange={(checked) =>
            updateAttribute({ id: r.id, data: { isActive: checked } })
          }
        />
      ),
    },
    {
      title: "Action",
      key: "action",
      render: (_: unknown, r: AttributeDef) => (
        <TableActionBtn
          id={r.id}
          editPath={`/admin/products/attributes/${r.id}`}
          onDelete={() => deleteAttribute(r.id)}
        />
      ),
    },
  ];

  return (
    <div className="overflow-x-auto rounded-lg border border-border-subtle">
      <Table
        columns={columns as any}
        dataSource={attributes}
        loading={isLoading}
        rowKey="id"
        pagination={{
          current: page,
          pageSize: PAGE_SIZE,
          total,
          onChange: setPage,
          showSizeChanger: false,
        }}
        locale={{
          emptyText: "No attributes match. Create one with “Add attribute”.",
        }}
        className="border-0"
        rowClassName="hover:bg-surface-bg transition-colors duration-150"
      />
    </div>
  );
};

export default AttributeTable;
