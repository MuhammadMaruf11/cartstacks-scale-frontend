"use client";

import { Tag } from "antd";

interface HistoryItem {
  id: string;
  productName: string;
  sku: string;
  type: string;
  quantity: number;
  previousStock: number;
  currentStock: number;
  performedBy: string;
  date: string;
  note: string;
}

interface Props {
  stock: HistoryItem;
}

export default function StockTemplate({ stock }: Props) {
  const getTypeDetails = (type: string) => {
    switch (type) {
      case "STOCK_IN":
        return {
          label: "Stock In (Restock)",
          color: "emerald",
          badgeColor: "blue",
        };
      case "STOCK_OUT":
        return {
          label: "Stock Out (Sale)",
          color: "rose",
          badgeColor: "volcano",
        };
      case "ADJUSTMENT":
        return {
          label: "Manual Adjustment",
          color: "purple",
          badgeColor: "purple",
        };
      default:
        return { label: type, color: "slate", badgeColor: "blue" };
    }
  };

  const typeDetails = getTypeDetails(stock.type);

  return (
    <div className="admin-card print:border-none print:shadow-none max-w-2xl mx-auto text-text-secondary">
      {/* ইনভয়েস হেডার */}
      <div className="flex justify-between items-start border-b border-border-subtle pb-6 mb-6">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-text-secondary">
            Inventory Movement Report
          </h2>
          <p className="text-xs text-text-secondary/70 mt-1">
            Reference ID:{" "}
            <span className="font-mono font-medium text-text-secondary">
              {stock.id}
            </span>
          </p>
        </div>
        <div className="text-right">
          <Tag
            color={typeDetails.badgeColor}
            className="text-xs font-semibold px-3 py-1 rounded-md uppercase"
          >
            {typeDetails.label}
          </Tag>
          <p className="text-xs text-text-secondary/70 mt-2">{stock.date}</p>
        </div>
      </div>

      {/* প্রোডাক্ট এবং স্টক ডিটেইলস */}
      <div className="space-y-6">
        {/* প্রোডাক্ট ইনফো কার্ড */}
        <div className="bg-surface-bg p-4 rounded-xl border border-border-subtle">
          <span className="text-xs font-semibold uppercase tracking-wider text-text-muted block mb-1">
            Product Information
          </span>
          <h3 className="admin-section-title">
            {stock.productName}
          </h3>
          <p className="text-xs text-text-secondary/70 mt-1">
            SKU:{" "}
            <code className="bg-surface-muted px-1.5 py-0.5 rounded text-text-secondary font-mono">
              {stock.sku}
            </code>
          </p>
        </div>

        {/* স্টক স্ট্যাটাস গ্রিড */}
        <div className="grid grid-cols-3 gap-4 text-center">
          <div className="bg-surface-bg p-4 rounded-xl border border-border-subtle">
            <span className="text-xs font-medium text-text-secondary/70 block">
              Previous Stock
            </span>
            <span className="text-xl font-bold text-text-secondary mt-1 block">
              {stock.previousStock}
            </span>
          </div>
          <div
            className={`p-4 rounded-xl border ${stock.type === "STOCK_IN" ? "bg-tertiary/10 border-tertiary/20" : "bg-badge-discount/10 border-badge-discount/30"}`}
          >
            <span className="text-xs font-medium text-text-secondary/70 block">
              Quantity Changed
            </span>
            <span
              className={`text-xl font-bold mt-1 block ${stock.type === "STOCK_IN" ? "text-tertiary" : "text-badge-discount"}`}
            >
              {stock.type === "STOCK_IN"
                ? `+${stock.quantity}`
                : stock.quantity}
            </span>
          </div>
          <div className="bg-surface-bg p-4 rounded-xl border border-border-subtle">
            <span className="text-xs font-medium text-text-secondary/70 block">
              Current Stock
            </span>
            <span className="text-xl font-bold text-text-secondary mt-1 block">
              {stock.currentStock}
            </span>
          </div>
        </div>

        {/* অতিরিক্ত তথ্য (Performed By & Note) */}
        <div className="border-t border-border-subtle pt-4 space-y-3">
          <div className="flex justify-between text-sm">
            <span className="text-text-secondary/70 font-medium">Performed By:</span>
            <span className="font-semibold text-text-secondary">
              {stock.performedBy}
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-text-secondary/70 font-medium">Log Note:</span>
            <span className="text-text-secondary italic">
              {stock.note || "No additional notes provided."}
            </span>
          </div>
        </div>
      </div>

      {/* প্রিন্ট ফুটর */}
      <div className="mt-8 pt-6 border-t border-border-subtle text-center text-xs text-text-muted">
        <p>This is a system-generated inventory movement report.</p>
      </div>
    </div>
  );
}
