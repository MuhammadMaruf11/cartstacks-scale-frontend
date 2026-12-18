import Link from "next/link";
import OrderComp from "../_components/OrderComp";
import { parseStatusParam } from "@/lib/orderStatusRoutes";

// All Orders: Website and third-party orders in ONE list. Create Order and Bulk CSV Orders are the two ways to add orders.
const OrdersPage = async ({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; status?: string | string[] }>;
}) => {
  const { view, status } = await searchParams;
  const initialStatus = parseStatusParam(status);
  return (
    <div>
      <div className="admin-page-header">
        <div className="min-w-0 flex-1">
          <h1 className="admin-page-title">All Orders</h1>
          <p className="admin-page-desc">
            Website orders and orders from every other platform, in one list.
            Use the filters to narrow it down.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/sales/orders/create"
            className="admin-btn admin-btn-primary"
          >
            Create Order
          </Link>
          <Link
            href="/admin/sales/orders/bulk-csv"
            className="admin-btn admin-btn-secondary"
          >
            Bulk CSV Orders
          </Link>
        </div>
      </div>
      {/* key: following an old status link while already on this page must re-apply the status filter */}
      <OrderComp
        key={initialStatus ?? "all"}
        initialView={view === "deleted" ? "deleted" : "active"}
        initialStatus={initialStatus}
      />
    </div>
  );
};

export default OrdersPage;
