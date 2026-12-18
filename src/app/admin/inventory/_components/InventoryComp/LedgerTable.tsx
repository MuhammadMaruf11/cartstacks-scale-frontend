"use client";

import React from "react";
import { Table, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import GlobalTableActions from "@/app/admin/_components/common/GlobalTableActionBtn";

export interface LedgerRow {
  id: string;
  date: string;
  type: string;
  quantity: number;
  performedBy: string;
  reason: string;
}

interface LedgerTableProps {
  data: LedgerRow[];
}

const TYPE_STYLE: Record<string, { color: string; label: string }> = {
  IN: { color: "blue", label: "Stock In" },
  OUT: { color: "volcano", label: "Stock Out" },
  ADJUSTMENT: { color: "purple", label: "Adjustment" },
  RETURN: { color: "gold", label: "Return" },
};

// Note: the ledger only stores a signed quantity delta + reason per
// movement (no purchase-price/expiry/profit tracking in the schema), so
// this shows the real fields rather than the previous mock's accounting
// columns that nothing here actually populates.
const LedgerTable: React.FC<LedgerTableProps> = ({ data }) => {
  const columns: ColumnsType<LedgerRow> = [
    {
      title: "Date",
      dataIndex: "date",
      key: "date",
      width: 160,
      render: (date: string) => new Date(date).toLocaleString(),
    },
    {
      title: "Type",
      dataIndex: "type",
      key: "type",
      width: 130,
      render: (type: string) => {
        const style = TYPE_STYLE[type] ?? { color: "default", label: type };
        return <Tag color={style.color}>{style.label}</Tag>;
      },
    },
    {
      title: "Qty Changed",
      dataIndex: "quantity",
      key: "quantity",
      width: 110,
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
      width: 150,
    },
    {
      title: "Note",
      dataIndex: "reason",
      key: "reason",
      render: (reason: string) => reason || "—",
    },
  ];

  return (
    <div id="ledger-table" className="">
      <GlobalTableActions
        tableId="ledger-table"
        fileName="inventory-ledger-report"
        title="Inventory Ledger Report"
      />
      <Table columns={columns} dataSource={data} pagination={{ pageSize: 10 }} rowKey="id" />
    </div>
  );
};

export default LedgerTable;
