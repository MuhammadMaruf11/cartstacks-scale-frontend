"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */

import { useEffect, useRef, useState } from "react";
import { Alert, Button, InputNumber, Modal, Select, Spin, Table, Tag } from "antd";
import { useQueryClient } from "@tanstack/react-query";
import { apiErrorMessage } from "@/lib/apiError";
import { notify } from "@/lib/notify";
import {
  CUSTOM_LABEL_LIMITS,
  PAPER_LABEL,
  PRINT_DESCRIPTION,
  PRINT_LABEL,
  checkHeadline,
  confirmLabel,
  defaultSelection,
  previewNote,
  printableIds,
  printedNote,
  reprintCount,
  selectTemplate,
  selectionError,
  templateInfo,
  templatesFor,
  type PaperId,
  type PrintCheckResult,
  type PrintCheckRow,
  type PrintDocumentType,
  type PrintSelection,
  type PrintTemplateId,
} from "@/lib/printDocuments";
import { printService, savePdfUrl } from "@/services/printService";

// PHASE 12C-A - review-then-print dialog shared by the order list (bulk) and the order detail page (single).
// 1) it asks the server which selected orders can be printed as this document (nothing is written),
// 2) shows the ones that will be skipped with the reason,
// 3) prints exactly the printable ones and opens the PDF. Every print is logged by the server.
// PHASE 12CB: the user picks the template and paper (e.g. invoice vs marketplace summary, A4 vs A5, 4x6 vs thermal label) and can
// PREVIEW the real document first. A preview is a separate server call that writes nothing (no print log, no invoice issued).

interface Props {
  open: boolean;
  documentType: PrintDocumentType;
  orderIds: string[];
  onClose: (printed: boolean) => void;
}

type Phase = "checking" | "review" | "printing" | "done" | "error";

export default function PrintDocumentModal({ open, documentType, orderIds, onClose }: Props) {
  const queryClient = useQueryClient();
  const [phase, setPhase] = useState<Phase>("checking");
  const [check, setCheck] = useState<PrintCheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ url: string; fileName: string; opened: boolean } | null>(null);
  const started = useRef(false); // the real print runs at most once per opening
  const [selection, setSelection] = useState<PrintSelection>(() => defaultSelection(documentType));
  const [preview, setPreview] = useState<{ url: string; note: string } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const previewUrl = useRef<string | null>(null);

  const dropPreview = () => {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = null;
    setPreview(null);
    setPreviewError(null);
  };
  useEffect(() => () => {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
  }, []);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    started.current = false;
    setPhase("checking");
    setCheck(null);
    setError(null);
    setSaved(null);
    setSelection(defaultSelection(documentType));
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = null;
    setPreview(null);
    setPreviewError(null);
    printService
      .check(documentType, orderIds)
      .then((res) => {
        if (cancelled) return;
        setCheck(res);
        setPhase("review");
      })
      .catch((e) => {
        if (cancelled) return;
        setError(apiErrorMessage(e, "Could not check these orders"));
        setPhase("error");
      });
    return () => {
      cancelled = true;
    };
  }, [open, documentType, orderIds]);

  const rows = check?.rows ?? [];
  const ids = printableIds(rows);
  const reprints = reprintCount(rows);
  const selErr = selectionError(selection);
  const tmpl = templateInfo(selection.templateId);

  // any change of template / paper / size makes the shown preview stale, so it is removed rather than left misleading
  const change = (next: PrintSelection) => {
    setSelection(next);
    dropPreview();
  };

  const runPreview = async () => {
    if (ids.length === 0 || selErr || previewLoading) return;
    setPreviewLoading(true);
    setPreviewError(null);
    try {
      const r = await printService.preview(documentType, ids, selection);
      if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
      previewUrl.current = r.url;
      setPreview({ url: r.url, note: previewNote({ previewedCount: r.previewedCount, selectedCount: r.selectedCount, skippedCount: r.skippedCount }) });
    } catch (e) {
      setPreviewError(apiErrorMessage(e, "Could not create the preview"));
    } finally {
      setPreviewLoading(false);
    }
  };

  const run = async () => {
    if (started.current || ids.length === 0) return;
    started.current = true;
    setPhase("printing");
    try {
      // only the orders the check said are printable are sent, so the PDF matches what was reviewed
      const r = await printService.printDocuments(documentType, ids, selection);
      setSaved(r);
      if (!r.opened) savePdfUrl(r.url, r.fileName); // popup blocked: download instead of losing the document
      queryClient.invalidateQueries({ queryKey: ["print-history"] });
      notify.success(`${PRINT_LABEL[documentType]} ready (${ids.length} order${ids.length === 1 ? "" : "s"}).`);
      setPhase("done");
    } catch (e) {
      started.current = false;
      setError(apiErrorMessage(e, "Could not create the PDF"));
      setPhase("error");
    }
  };

  const columns = [
    { title: "Order", dataIndex: "orderNumber", render: (v: string | null, r: PrintCheckRow) => v ?? r.id },
    {
      title: "Result",
      render: (_: unknown, r: PrintCheckRow) =>
        r.printable ? <Tag color="green">Will print</Tag> : <Tag color="gold">Skipped</Tag>,
      width: 100,
    },
    {
      title: "Details",
      render: (_: unknown, r: PrintCheckRow) =>
        r.printable ? <span className="text-text-secondary/70">{printedNote(r)}</span> : <span>{r.reason}</span>,
    },
  ];

  return (
    <Modal
      open={open}
      title={`${PRINT_LABEL[documentType]} - ${orderIds.length} order${orderIds.length === 1 ? "" : "s"}`}
      onCancel={() => onClose(phase === "done")}
      width={preview ? 900 : 720}
      mask={{ closable: phase !== "printing" }}
      closable={phase !== "printing"}
      footer={
        phase === "done" ? (
          <Button type="primary" onClick={() => onClose(true)}>
            Close
          </Button>
        ) : (
          [
            <Button key="cancel" onClick={() => onClose(false)} disabled={phase === "printing"}>
              Cancel
            </Button>,
            <Button key="print" type="primary" onClick={run} loading={phase === "printing"} disabled={phase !== "review" || ids.length === 0 || !!selErr}>
              {ids.length ? confirmLabel(documentType, ids.length) : "Nothing to print"}
            </Button>,
          ]
        )
      }
    >
      <p className="text-sm text-text-secondary/80 mb-3">{PRINT_DESCRIPTION[documentType]}</p>

      {phase === "checking" && (
        <div className="py-8 text-center">
          <Spin /> <span className="ml-2">Checking the selected orders...</span>
        </div>
      )}

      {phase === "error" && <Alert type="error" showIcon title={error} className="mb-3" />}

      {check && phase !== "checking" && (
        <>
          <Alert
            type={check.printableCount === 0 ? "warning" : check.printableCount < check.requested ? "info" : "success"}
            showIcon
            title={checkHeadline(check)}
            className="mb-3"
          />
          {reprints > 0 && phase !== "done" && (
            <Alert
              type="info"
              showIcon
              className="mb-3"
              title={`${reprints} of these ${reprints === 1 ? "has" : "have"} been printed before. Printing again is allowed and is recorded as another print.`}
            />
          )}
          {phase === "done" && saved && (
            <Alert
              type="success"
              showIcon
              className="mb-3"
              title={
                saved.opened
                  ? "The PDF opened in a new tab. Use its Print or Download button."
                  : "Your browser blocked the new tab, so the PDF was downloaded instead."
              }
              action={
                <Button size="small" onClick={() => savePdfUrl(saved.url, saved.fileName)}>
                  Download again
                </Button>
              }
            />
          )}
          {phase !== "done" && ids.length > 0 && (
            <div className="mb-3 rounded border border-gray-200 p-3" data-testid="print-template-picker">
              <div className="flex flex-wrap items-end gap-3">
                <label className="text-xs text-text-secondary/80">
                  Template
                  <Select
                    className="!w-64 block"
                    value={selection.templateId}
                    disabled={phase === "printing"}
                    onChange={(v: PrintTemplateId) => change(selectTemplate(documentType, v))}
                    options={templatesFor(documentType).map((t) => ({ value: t.id, label: t.label }))}
                  />
                </label>
                <label className="text-xs text-text-secondary/80">
                  Paper
                  <Select
                    className="!w-60 block"
                    value={selection.paper}
                    disabled={phase === "printing"}
                    onChange={(v: PaperId) => change({ ...selection, paper: v, customWidthMm: v === "CUSTOM" ? selection.customWidthMm ?? 100 : undefined, customHeightMm: v === "CUSTOM" ? selection.customHeightMm ?? 150 : undefined })}
                    options={tmpl.papers.map((p) => ({ value: p, label: PAPER_LABEL[p] }))}
                  />
                </label>
                {selection.paper === "CUSTOM" && (
                  <>
                    <label className="text-xs text-text-secondary/80">
                      Width (mm)
                      <InputNumber className="block" min={CUSTOM_LABEL_LIMITS.minWidthMm} max={CUSTOM_LABEL_LIMITS.maxWidthMm} value={selection.customWidthMm} onChange={(v) => change({ ...selection, customWidthMm: v ?? undefined })} />
                    </label>
                    <label className="text-xs text-text-secondary/80">
                      Height (mm)
                      <InputNumber className="block" min={CUSTOM_LABEL_LIMITS.minHeightMm} max={CUSTOM_LABEL_LIMITS.maxHeightMm} value={selection.customHeightMm} onChange={(v) => change({ ...selection, customHeightMm: v ?? undefined })} />
                    </label>
                  </>
                )}
                <Button onClick={runPreview} loading={previewLoading} disabled={!!selErr || phase !== "review"}>
                  Preview
                </Button>
              </div>
              <p className="mt-2 mb-0 text-xs text-text-secondary/70">{tmpl.description}</p>
              {selErr && <Alert className="mt-2" type="warning" showIcon title={selErr} />}
              {previewError && <Alert className="mt-2" type="error" showIcon title={previewError} />}
              {preview && (
                <div className="mt-3">
                  <div className="mb-1 text-xs text-text-secondary/80">{preview.note} Nothing has been printed or saved yet.</div>
                  <iframe title="Document preview" src={preview.url} className="w-full rounded border border-gray-300" style={{ height: 520 }} />
                </div>
              )}
            </div>
          )}
          <Table size="small" rowKey="id" columns={columns as any} dataSource={rows} pagination={rows.length > 8 ? { pageSize: 8, size: "small" } : false} />
        </>
      )}
    </Modal>
  );
}
