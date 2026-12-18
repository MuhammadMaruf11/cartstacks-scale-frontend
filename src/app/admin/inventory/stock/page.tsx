"use client";

import { useInventorySummary } from "@/hooks/useInventory";
import InventoryComp from "../_components/InventoryComp";

const InventoryPage = () => {
  const { data } = useInventorySummary();
  const summary = data?.data ?? data;

  return (
    <main className="">
      <div className="admin-page-header">

        <div className="min-w-0 flex-1">
<h1 className="admin-page-title">
          All Inventory Items
        </h1>
        <div className="admin-page-desc text-sm text-text-secondary/80">
          {summary
            ? `${summary.lowStock} low stock, ${summary.outOfStock} out of stock`
            : "Loading inventory summary..."}
        </div>
</div>
      </div>
      <InventoryComp />
    </main>
  );
};

export default InventoryPage;
