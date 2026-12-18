"use client";

import { use } from "react";
import LedgerComp from "../../../_components/InventoryComp/LedgerComp";

export default function LedgerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <div className="">
      <div className="admin-page-header">

        <div className="min-w-0 flex-1">
<h1 className="admin-page-title">Product Stock Ledger</h1>
<p className="admin-page-desc">Chronological stock movements for this product.</p>
</div>
      </div>
      <LedgerComp inventoryId={id} />
    </div>
  );
}
