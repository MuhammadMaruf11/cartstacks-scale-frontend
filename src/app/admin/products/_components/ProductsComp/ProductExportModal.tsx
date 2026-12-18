"use client";

import { useState } from "react";
import { Modal, Radio } from "antd";
import { notify } from "@/lib/notify";
import { productImportService } from "@/services/bulkUploadService";
import { buildExportRequest, describeExport, hasActiveFilters, type ExportScope } from "@/lib/productExport";

interface Props {
  open: boolean;
  onClose: () => void;
  selectedIds: string[];
  search: string;
  filters: Record<string, unknown>;
  filteredTotal?: number;
}

/** PHASE 12A — choose what to export (selected / filtered / all), then download the CSV. The server re-checks permissions. */
export default function ProductExportModal({ open, onClose, selectedIds, search, filters, filteredTotal }: Props) {
  const filtered = hasActiveFilters(search, filters);
  const [scope, setScope] = useState<ExportScope | null>(null);
  const [withVariations, setWithVariations] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // default: selected products if any, else the current filtered list, else everything
  const effective: ExportScope = scope ?? (selectedIds.length > 0 ? "selected" : filtered ? "filtered" : "all");
  const empty = effective === "selected" && selectedIds.length === 0;

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await productImportService.exportProducts(
        buildExportRequest({ scope: effective, selectedIds, search, filters, includeVariations: withVariations }),
      );
      notify.success(`Exported ${r.products} product${r.products === 1 ? "" : "s"} (${r.rows} line${r.rows === 1 ? "" : "s"}).`);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "The export could not be created.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Export products to CSV"
      onCancel={busy ? undefined : onClose}
      onOk={run}
      okText={busy ? "Preparing…" : "Download CSV"}
      okButtonProps={{ disabled: busy || empty, loading: busy }}
      cancelButtonProps={{ disabled: busy }}
      destroyOnHidden
    >
      <p className="mb-3 text-sm text-text-secondary">
        The file opens in Excel and can be edited and imported again. One line is written per variation.
      </p>
      <Radio.Group value={effective} onChange={(e) => setScope(e.target.value)} className="flex flex-col gap-2" disabled={busy}>
        <Radio value="selected" disabled={selectedIds.length === 0}>
          Selected products ({selectedIds.length})
        </Radio>
        <Radio value="filtered" disabled={!filtered}>
          Current search &amp; filters{filtered ? "" : " (none applied)"}
        </Radio>
        <Radio value="all">All products</Radio>
      </Radio.Group>
      <p className="mt-3 text-sm" data-testid="export-scope-text">
        {describeExport(effective, { selected: selectedIds.length, filteredTotal })}
      </p>
      <label className="mt-3 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={withVariations} onChange={(e) => setWithVariations(e.target.checked)} disabled={busy} />
        Include variations (SKU, attributes, prices)
      </label>
      {error && (
        <div role="alert" className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}
    </Modal>
  );
}
