"use client";

import React from "react";
import { Table, Tag } from "antd";

export interface HistoryRow {
  id: string;
  productName: string;
  sku: string;
  type: string; // IN | OUT | ADJUSTMENT | RETURN
  quantity: number; // signed delta, as stored on the ledger
  performedBy: string;
  date: string;
  reason: string;
}

interface Props {
  data: HistoryRow[];
}

const TYPE_STYLE: Record<string, { color: string; label: string }> = {
  IN: { color: "blue", label: "Stock In" },
  OUT: { color: "volcano", label: "Stock Out" },
  ADJUSTMENT: { color: "purple", label: "Adjustment" },
  RETURN: { color: "gold", label: "Return" },
};

// Note: the ledger stores a signed quantity delta per movement, not a
// before/after snapshot, so this shows the change itself rather than a
// fabricated "previous → current stock" figure the schema doesn't track.
export default function InventoryHistoryTable({ data }: Props) {
  const columns = [
    {
      title: "Product Info",
      dataIndex: "productName",
      key: "productName",
      render: (text: string, record: HistoryRow) => (
        <div>
          <div className="font-semibold text-text-secondary">{text}</div>
          <code className="text-xs text-text-secondary/70 bg-surface-muted px-1.5 py-0.5 rounded">{record.sku}</code>
        </div>
      ),
    },
    {
      title: "Type",
      dataIndex: "type",
      key: "type",
      render: (type: string) => {
        const style = TYPE_STYLE[type] ?? { color: "default", label: type };
        return <Tag color={style.color}>{style.label}</Tag>;
      },
    },
    {
      title: "Qty Changed",
      dataIndex: "quantity",
      key: "quantity",
      render: (qty: number) => (
        <span className={`font-bold ${qty >= 0 ? "text-tertiary" : "text-badge-discount"}`}>
          {qty >= 0 ? `+${qty}` : qty}
        </span>
      ),
    },
    {
      title: "Performed By",
      dataIndex: "performedBy",
      key: "performedBy",
      render: (text: string) => <span className="text-text-secondary text-sm">{text}</span>,
    },
    {
      title: "Date & Time",
      dataIndex: "date",
      key: "date",
      render: (date: string) => <span className="text-text-secondary/70 text-xs">{new Date(date).toLocaleString()}</span>,
    },
    {
      title: "Note",
      dataIndex: "reason",
      key: "reason",
      render: (reason: string) => <span className="text-text-secondary/70 italic text-xs">{reason || "—"}</span>,
    },
  ];

  return (
    <div className="overflow-hidden">
      <Table
        dataSource={data}
        columns={columns}
        rowKey="id"
        pagination={{ pageSize: 10 }}
        className="border border-border-subtle rounded-xl"
      />
    </div>
  );
}
