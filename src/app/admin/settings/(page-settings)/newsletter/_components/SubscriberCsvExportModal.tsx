"use client";

import { useState } from "react";
import { Alert, Input, Modal, Radio, Select } from "antd";
import toast from "react-hot-toast";
import { subscriberCsvService } from "@/services/subscriberCsvService";
import { buildExportRequest, describeExport, hasActiveFilters, type CsvExportScope, type ExportFilters } from "@/lib/subscriberCsv";

export default function SubscriberCsvExportModal({ open, onClose, selectedIds, filters, filteredTotal, total }: {
  open: boolean; onClose: () => void; selectedIds: string[]; filters: ExportFilters; filteredTotal?: number; total?: number;
}) {
  const [scope, setScope] = useState<CsvExportScope>("filtered");
  const [source, setSource] = useState<string | undefined>();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const effective: CsvExportScope = scope === "selected" && selectedIds.length === 0 ? "filtered" : scope;
  const extra = effective === "filtered" || effective === "all";

  const go = async () => {
    if (busy) return;
    if (effective === "selected" && selectedIds.length === 0) return toast.error("Select at least one contact first");
    setBusy(true);
    try {
      const body = buildExportRequest({ scope: effective, selectedIds, filters, source, createdFrom: from || undefined, createdTo: to || undefined });
      const r = await subscriberCsvService.exportContacts(body);
      toast.success(`Exported ${r.rows.toLocaleString("en-US")} contact${r.rows === 1 ? "" : "s"}`);
      onClose();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onCancel={onClose} title="Export subscribers to CSV" okText="Export CSV" onOk={go} confirmLoading={busy} destroyOnClose>
      <div className="space-y-3 text-sm">
        <Radio.Group value={effective} onChange={(e) => setScope(e.target.value)} className="flex flex-col gap-1">
          <Radio value="selected" disabled={selectedIds.length === 0}>{describeExport("selected", { selected: selectedIds.length })}</Radio>
          <Radio value="filtered">{describeExport("filtered", { selected: 0, filteredTotal })}{!hasActiveFilters(filters) && " (no filters set = everyone)"}</Radio>
          <Radio value="all">Everyone: {describeExport("all", { selected: 0, total })}</Radio>
        </Radio.Group>
        {extra && (
          <div className="grid gap-2 sm:grid-cols-3">
            <Select allowClear placeholder="Source" value={source} onChange={setSource} options={[{ value: "signup", label: "Storefront sign-up" }, { value: "admin", label: "Added by admin" }, { value: "import", label: "Imported" }]} />
            <Input type="date" aria-label="Created from" value={from} onChange={(e) => setFrom(e.target.value)} />
            <Input type="date" aria-label="Created to" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        )}
        <Alert type="info" showIcon title="The file includes each contact’s consent status, date, source and evidence note so it can be checked or re-imported safely. Re-importing never changes consent." />
        <Alert type="warning" showIcon title="This file contains personal data. Store and share it carefully." />
      </div>
    </Modal>
  );
}
