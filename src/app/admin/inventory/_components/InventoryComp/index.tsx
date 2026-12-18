"use client";

import { useMemo, useState } from "react";
import InventoryFilters from "./InventoryFilters";
import InventoryTable, { InventoryRow } from "./InventoryTable";
import LowStockAlertComp from "./LowStockAlertComp";
import { useInventory } from "@/hooks/useInventory";
import { useDebounce } from "@/hooks/useDebounce";

const InventoryComp = () => {
  const [search, setSearch] = useState("");
  const [stockStatus, setStockStatus] = useState<
    "in-stock" | "low-stock" | "out-of-stock" | undefined
  >(undefined);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const debouncedSearch = useDebounce(search, 400);

  const { data, isLoading } = useInventory({
    page,
    limit: pageSize,
    search: debouncedSearch || undefined,
    lowStockOnly: stockStatus === "low-stock" ? true : undefined,
    outOfStockOnly: stockStatus === "out-of-stock" ? true : undefined,
  });

  const payload = data?.data ?? data;
  const rawItems = payload?.data ?? [];
  const meta = payload?.meta;

  const rows: InventoryRow[] = useMemo(
    () =>
      rawItems.map((item: any) => ({
        id: item.id,
        productName: item.productVariation?.product?.name ?? "Unknown product",
        variant: [item.productVariation?.color?.name, item.productVariation?.size?.name]
          .filter(Boolean)
          .join(" / "),
        image: item.productVariation?.product?.thumbnail,
        sellingPrice: Number(item.productVariation?.salePrice ?? item.productVariation?.price ?? 0),
        quantity: item.quantity,
        lowStockThreshold: item.lowStockThreshold,
        isLowStock: item.isLowStock,
      })),
    [rawItems],
  );

  const lowStockItems = rows.filter((r) => r.isLowStock && r.quantity > 0);

  return (
    <div className="space-y-4">
      <LowStockAlertComp lowStockItems={lowStockItems} />
      <InventoryFilters
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        stockStatus={stockStatus}
        onStockStatusChange={(v) => {
          setStockStatus(v);
          setPage(1);
        }}
        onReset={() => {
          setSearch("");
          setStockStatus(undefined);
          setPage(1);
        }}
      />
      <InventoryTable
        data={rows}
        loading={isLoading}
        total={meta?.total}
        page={page}
        pageSize={pageSize}
        onPageChange={(p) => setPage(p)}
      />
    </div>
  );
};

export default InventoryComp;
