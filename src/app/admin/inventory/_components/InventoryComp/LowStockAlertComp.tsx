/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Alert } from "antd";

const LowStockAlertComp = ({ lowStockItems }: { lowStockItems: any[] }) => {
  if (lowStockItems.length === 0) return null;

  return (
    <div className="mb-6">
      <Alert
        title="Low Stock Warning"
        description={`You have ${lowStockItems.length} products running low on stock. Please restock soon.`}
        type="warning"
        showIcon
        closable
      />
    </div>
  );
};

export default LowStockAlertComp;
