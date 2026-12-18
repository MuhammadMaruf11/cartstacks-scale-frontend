"use client";

import { useMemo } from "react";
import { Skeleton } from "antd";
import LedgerTable, { LedgerRow } from "./LedgerTable";
import LedgerFilter from "./LedgerFilters";
import { useInventoryLedger } from "@/hooks/useInventory";

const LedgerComp = ({ inventoryId }: { inventoryId: string }) => {
  const { data, isLoading } = useInventoryLedger(inventoryId, { page: 1, limit: 100 });
  const rawEntries = data?.data?.data ?? data?.data ?? [];

  const rows: LedgerRow[] = useMemo(
    () =>
      rawEntries.map((entry: any) => ({
        id: entry.id,
        date: entry.createdAt,
        type: entry.type,
        quantity: entry.quantity,
        performedBy: entry.createdBy?.name ?? "System",
        reason: entry.reason ?? "",
      })),
    [rawEntries],
  );

  return (
    <div className="space-y-4">
      <LedgerFilter />
      {isLoading ? <Skeleton active paragraph={{ rows: 6 }} /> : <LedgerTable data={rows} />}
    </div>
  );
};

export default LedgerComp;
