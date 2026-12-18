/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { use } from "react";
import { Alert, Button, Skeleton } from "antd";
import AdminPageHeader from "../../../../_components/common/AdminPageHeader";
import OrderForm from "../../../_components/OrderForm/OrderForm";
import { useOrderForEdit } from "@/hooks/useOrderManage";
import { useOrderAccess } from "@/hooks/useOrderAccess";

// Edit Order: one screen for Website and third-party orders (like the Product edit screen). Order status and payment status are
// changed with their own actions in All Orders, not here.
export default function EditOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, isLoading, isError, refetch, isFetching } = useOrderForEdit(id);
  const { canUpdate, isLoading: accessLoading } = useOrderAccess();
  const order = data as any;

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={order ? `Edit order ${order.orderNumber}` : "Edit order"}
        description="Change the customer, address, platform, items and amounts. Use Update status / Update payment in All Orders for those."
        backHref={order ? `/admin/sales/orders/${id}` : "/admin/sales/orders"}
        backLabel={order ? "Back to order" : "All orders"}
      />
      {!accessLoading && !canUpdate ? (
        <Alert type="warning" showIcon title="You don't have permission to edit orders." description="Ask a Super Admin to grant the “orders.update” permission to your role." />
      ) : isLoading ? (
        <Skeleton active paragraph={{ rows: 10 }} />
      ) : isError || !order ? (
        <Alert
          type="error"
          showIcon
          title="Could not load this order"
          description="It may have been deleted, or you may not have access."
          action={<Button onClick={() => refetch()}>Retry</Button>}
        />
      ) : (
        // key: a reloaded order (after a stale-edit conflict) resets the form to the fresh values
        <OrderForm key={`${order.id}-${order.updatedAt}`} mode="edit" order={order} onReload={() => refetch()} />
      )}
      {isFetching && !isLoading && <span className="sr-only">Refreshing</span>}
    </div>
  );
}
