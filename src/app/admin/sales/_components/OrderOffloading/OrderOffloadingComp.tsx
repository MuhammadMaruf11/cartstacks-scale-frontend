"use client";

import { Alert, Tabs } from "antd";
import { usePermissions } from "@/hooks/usePermissions";
import AutoTab from "./AutoTab";
import PackagesTab from "./PackagesTab";
import SelectOrdersTab from "./SelectOrdersTab";
import StorageStatusPanel from "./StorageStatusPanel";

// PHASE 11EH — Order Offloading. Offloading moves a finished order's line items into a verified package stored on the server;
// the order number, totals, payments, invoice and history stay in the database, and the order can be restored at any time.
export default function OrderOffloadingComp() {
  const { hasPermission, isLoading } = usePermissions() as { hasPermission: (k: string) => boolean; isLoading?: boolean };
  if (!isLoading && !hasPermission("orders.offload")) {
    return (
      <div className="admin-card p-4 sm:p-6">
        <Alert type="warning" showIcon title="You don't have permission to use order offloading." description="Ask a Super Admin to grant the “orders.offload” permission to your role." />
      </div>
    );
  }
  return (
    <div className="admin-card">
      <StorageStatusPanel />
      <Tabs
        destroyOnHidden
        items={[
          { key: "select", label: "Select orders", children: <SelectOrdersTab /> },
          { key: "packages", label: "Packages", children: <PackagesTab /> },
          { key: "auto", label: "Automatic & settings", children: <AutoTab /> },
        ]}
      />
    </div>
  );
}
