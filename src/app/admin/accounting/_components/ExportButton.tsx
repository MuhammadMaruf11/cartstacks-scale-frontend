"use client";

import { useState } from "react";
import { Button } from "antd";
import toast from "react-hot-toast";
import { DownloadOutlined } from "@ant-design/icons";
import { accountingService } from "@/services/accountingService";
import { usePermissions } from "@/hooks/usePermissions";

/** CSV with exactly the filters currently on screen. Hidden without accounting.export (the API enforces it too). */
export function ExportButton({ dataset, params }: { dataset: "transactions" | "expenses" | "orders"; params: Record<string, string | undefined> }) {
  const { hasPermission } = usePermissions();
  const [busy, setBusy] = useState(false);
  if (!hasPermission("accounting.export")) return null;
  const run = async () => {
    setBusy(true);
    try {
      await accountingService.downloadCsv(dataset, params);
    } catch (e: unknown) {
      // a refused export (too many rows / bad dates) arrives as a JSON blob
      const blob = (e as { response?: { data?: Blob } })?.response?.data;
      let text = "Export failed. Please try again.";
      if (blob instanceof Blob) {
        try {
          text = (JSON.parse(await blob.text()) as { message?: string }).message ?? text;
        } catch {
          /* keep the generic message */
        }
      }
      toast.error(text);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button icon={<DownloadOutlined />} loading={busy} onClick={run}>
      Export CSV
    </Button>
  );
}
