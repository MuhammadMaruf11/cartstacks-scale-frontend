"use client";

import { Alert } from "antd";
import AdminPageHeader from "../../../_components/common/AdminPageHeader";
import OrderForm from "../../_components/OrderForm/OrderForm";
import { useOrderAccess } from "@/hooks/useOrderAccess";

// Create Order: ONE form for Website orders and orders placed on another platform. Many orders at once: Bulk CSV Orders.
export default function CreateOrderPage() {
  const { canCreate, canImport, isLoading } = useOrderAccess();
  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Create Order"
        description="Record one order. Choose Website for an order fulfilled from your own stock, or choose the platform where it was placed. To add many orders from a spreadsheet, use Bulk CSV Orders."
        backHref="/admin/sales/orders"
        backLabel="All orders"
      />
      {!isLoading && !canCreate && !canImport ? (
        <Alert type="warning" showIcon title="You don't have permission to create orders." description="Ask a Super Admin to grant the “orders.create” (website orders) or “orders.import” (other platforms) permission to your role." />
      ) : (
        <OrderForm mode="create" />
      )}
    </div>
  );
}
