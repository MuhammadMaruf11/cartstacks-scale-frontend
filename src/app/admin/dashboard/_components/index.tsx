import Link from "next/link";
import VisitorAnalytics from "./VisitorAnalytics";
import ProductEngagement from "./ProductEngagement";
import SalesAnalytics from "./SalesAnalytics";
import TopSellingProducts from "./TopSellingProducts";
import StockAlerts from "./StockAlerts";
import { OrderStatusBreakdown, RecentOrders } from "./OrderOverview";

export default function AdminDashboardComp() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="admin-page-title">Dashboard</h1>
          <p className="mt-1 text-sm text-text-muted">
            Sales, orders, stock and traffic from your store data.
          </p>
        </div>
        <Link
          href="/admin/reports"
          className="inline-flex items-center justify-center rounded-lg border border-border-subtle bg-white px-4 py-2 text-sm font-medium text-text-secondary shadow-sm hover:bg-surface-muted"
        >
          Open reports
        </Link>
      </div>

      <SalesAnalytics />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="min-w-0 xl:col-span-2">
          <RecentOrders />
        </div>
        <OrderStatusBreakdown />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <TopSellingProducts />
        <StockAlerts />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <VisitorAnalytics />
        <ProductEngagement />
      </div>
    </div>
  );
}
