"use client";

import { useState } from "react";
import { Button, Dropdown } from "antd";
import { PrinterOutlined, DownOutlined } from "@ant-design/icons";
import PrintDocumentModal from "./PrintDocumentModal";
import { PRINT_LABEL, printDocumentTypesFor, type PrintDocumentType } from "@/lib/printDocuments";
import { usePermissions } from "@/hooks/usePermissions";

// PHASE 12C-A - "Print documents" button for ONE order (order detail page). Hidden unless the caller holds orders.print
// (the server enforces it again). Which documents the order is actually eligible for is decided by the server and shown in
// the dialog, so a Pending order simply reports "no invoice yet" instead of the menu guessing statuses.
export default function PrintMenu({ orderId }: { orderId: string }) {
  const [type, setType] = useState<PrintDocumentType | null>(null);
  // 12C-A-F3: the Invoice option additionally needs invoices.print (the server enforces it again)
  const { hasPermission } = usePermissions();
  const types = printDocumentTypesFor(hasPermission("invoices.print"));
  return (
    <>
      <Dropdown
        trigger={["click"]}
        menu={{
          items: types.map((t) => ({ key: t, label: PRINT_LABEL[t], onClick: () => setType(t) })),
        }}
      >
        <Button icon={<PrinterOutlined />}>
          Print documents <DownOutlined />
        </Button>
      </Dropdown>
      {type && <PrintDocumentModal open documentType={type} orderIds={[orderId]} onClose={() => setType(null)} />}
    </>
  );
}
