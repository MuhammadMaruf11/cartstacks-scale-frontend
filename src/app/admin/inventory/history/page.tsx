import InventoryHistoryComp from "../_components/InventoryComp/InventoryHistoryComp";

export default function InventoryHistoryPage() {
  return (
    <div className="space-y-6">
      <div className="admin-page-header">

        <div className="min-w-0 flex-1">
<h1 className="admin-page-title">Stock History</h1>
<p className="admin-page-desc">Every stock movement across products and variants.</p>
</div>
      </div>
      <InventoryHistoryComp />
    </div>
  );
}
