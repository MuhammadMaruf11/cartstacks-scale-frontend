/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useState, useMemo } from "react";
import { Skeleton } from "antd";
import InventoryHistoryFilters from "./InventoryHistoryFilters";
import InventoryHistoryTable, { HistoryRow } from "./InventoryHistoryTable";
import { useAllStockLedgerEntries } from "@/hooks/useInventory";
import dayjs from "dayjs";

export default function InventoryHistoryComp() {
  const [filters, setFilters] = useState({
    search: "",
    type: "ALL",
    dateRange: null as [dayjs.Dayjs, dayjs.Dayjs] | null,
  });

  const { data, isLoading } = useAllStockLedgerEntries({ page: 1, limit: 100 });
  const rawEntries = data?.data?.data ?? data?.data ?? [];

  const rows: HistoryRow[] = useMemo(
    () =>
      rawEntries.map((entry: any) => ({
        id: entry.id,
        productName: entry.inventory?.productVariation?.product?.name ?? "Unknown product",
        sku: entry.inventory?.productVariation?.sku ?? "—",
        type: entry.type,
        quantity: entry.quantity,
        performedBy: entry.createdBy?.name ?? "System",
        date: entry.createdAt,
        reason: entry.reason ?? "",
      })),
    [rawEntries],
  );

  const handleFilterChange = (newFilters: any) => {
    setFilters((prev) => ({ ...prev, ...newFilters }));
  };

  const filteredData = useMemo(() => {
    return rows.filter((item) => {
      const matchesSearch =
        item.productName.toLowerCase().includes(filters.search.toLowerCase()) ||
        item.sku.toLowerCase().includes(filters.search.toLowerCase());

      const matchesType = filters.type === "ALL" || item.type === filters.type;

      let matchesDate = true;
      if (filters.dateRange && filters.dateRange[0] && filters.dateRange[1]) {
        const itemDate = dayjs(item.date);
        matchesDate =
          itemDate.isAfter(dayjs(filters.dateRange[0]).startOf("day")) &&
          itemDate.isBefore(dayjs(filters.dateRange[1]).endOf("day"));
      }

      return matchesSearch && matchesType && matchesDate;
    });
  }, [rows, filters]);

  return (
    <div className="admin-card space-y-5">
      <InventoryHistoryFilters onFilterChange={handleFilterChange} />
      {isLoading ? <Skeleton active paragraph={{ rows: 5 }} /> : <InventoryHistoryTable data={filteredData} />}
    </div>
  );
}
