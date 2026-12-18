/* eslint-disable react-hooks/set-state-in-effect */
"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Modal,
  Radio,
  Select,
  Spin,
  Table,
  Tag,
} from "antd";
import { useQueryClient } from "@tanstack/react-query";
import { notify } from "@/lib/notify";
import { saveBlob } from "@/lib/saveBlob";
import {
  FORMAT_HELP,
  FORMAT_LABEL,
  PREVIEW_MAX_INVOICES,
  buildExportRequest,
  checkHeadline,
  groupProblems,
  newRequestId,
  outcomeText,
  problemLabel,
  type ExportCheckResult,
  type ExportFormat,
  type ExportProblem,
  type ExportSelection,
  type ExportSource,
} from "@/lib/invoiceExport";
import {
  PAPER_LABEL,
  defaultSelection,
  selectTemplate,
  selectionBody,
  selectionError,
  templateInfo,
  templatesFor,
  type PrintSelection,
  type PrintTemplateId,
} from "@/lib/printDocuments";
import {
  InvoiceExportError,
  invoiceExportService,
  printPdfBlob,
} from "@/services/invoiceExportService";
import { exportProblemsCsv, reportFileName } from "@/lib/invoiceSend";

// PHASE 12CC - ONE export dialog for BOTH pages (All Orders: source ORDERS, Invoice Management: source INVOICES).
//  1) a dry run asks the server what the selection holds and which records cannot be exported (nothing is written);
//  2) the user picks template, paper and format (one combined PDF, ZIP of separate PDFs, or print) and may preview the real PDF;
//  3) records that will be skipped are listed with their reason and must be acknowledged - nothing is skipped silently;
//  4) the server re-checks everything on the real run (permissions, the matching count, duplicates).

interface Props {
  open: boolean;
  source: ExportSource;
  selection: ExportSelection;
  /** the filters applied to the list (sent when the selection is "all matching") */
  filter: Record<string, unknown>;
  /** the live matching count shown on the page */
  matchingTotal?: number;
  /** ids on the current page, used for the preview of an all-matching selection */
  pageIds?: string[];
  initialFormat: ExportFormat;
  allowedFormats: ExportFormat[];
  onClose: (exported: boolean) => void;
}

type Phase = "checking" | "ready" | "running" | "done" | "error";

export default function InvoiceExportModal({
  open,
  source,
  selection,
  filter: liveFilter,
  matchingTotal,
  pageIds = [],
  initialFormat,
  allowedFormats,
  onClose,
}: Props) {
  const queryClient = useQueryClient();
  // The filters as they were when the dialog opened: a list that refetches or re-renders underneath must never change what this
  // dialog exports (and it keeps the effect below from re-running on every parent render).
  const [filter] = useState(liveFilter);
  const noun = source === "ORDERS" ? "order" : "invoice";
  const [phase, setPhase] = useState<Phase>("checking");
  const [check, setCheck] = useState<ExportCheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<ExportProblem[]>([]);
  const [ack, setAck] = useState(false);
  const [format, setFormat] = useState<ExportFormat>(
    allowedFormats.includes(initialFormat)
      ? initialFormat
      : (allowedFormats[0] ?? "COMBINED_PDF"),
  );
  const [sel, setSel] = useState<PrintSelection>(() =>
    defaultSelection("INVOICE"),
  );
  const [expected, setExpected] = useState<number | undefined>(matchingTotal);
  const [result, setResult] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ url: string; note: string } | null>(
    null,
  );
  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  // one id per click of "Export": a double click or a retry of the same click can never write a second print log
  const requestId = useRef<string>(newRequestId());
  const running = useRef(false);

  const body = useCallback(
    (extra: Partial<Parameters<typeof buildExportRequest>[0]> = {}) =>
      buildExportRequest({
        source,
        selection,
        filter,
        matchingTotal: expected,
        format,
        ...selectionBody(sel),
        ...extra,
      } as any),
    [source, selection, filter, expected, format, sel],
  );

  // 1) dry run, on open and whenever the user accepts a new matching count
  const runCheck = useCallback(async () => {
    setPhase("checking");
    setError(null);
    setAck(false);
    try {
      const c = await invoiceExportService.check(
        buildExportRequest({
          source,
          selection,
          filter,
          matchingTotal: expected,
          format: initialFormat,
        }),
      );
      setCheck(c);
      setProblems(c.problems);
      setPhase("ready");
    } catch (e) {
      setError(
        e instanceof InvoiceExportError
          ? e.parsed.message
          : "Could not check the selection.",
      );
      setPhase("error");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, selection, filter, expected]);

  useEffect(() => {
    if (open) void runCheck();
  }, [open, runCheck]);

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview.url);
    },
    [preview],
  );

  const tplError = selectionError(sel);
  const exportable = check?.exportable ?? 0;
  const mustAck = problems.length > 0;
  const canRun =
    phase === "ready" &&
    exportable > 0 &&
    !tplError &&
    (!mustAck || ack) &&
    !check?.selectionChanged &&
    allowedFormats.includes(format);

  const showPreview = async () => {
    const ids = selection.allMatching ? pageIds : selection.ids;
    if (!ids.length) {
      setPreviewError("Preview needs at least one visible record.");
      return;
    }
    setPreviewBusy(true);
    setPreviewError(null);
    try {
      const shown = ids.slice(0, PREVIEW_MAX_INVOICES);
      const r = await invoiceExportService.preview(
        buildExportRequest({
          source,
          selection: { ids: shown, allMatching: false, filterKey: null },
          filter: {},
          format: "COMBINED_PDF",
          acknowledgeSkipped: true,
          ...selectionBody(sel),
        } as any),
      );
      setPreview((old) => {
        if (old) URL.revokeObjectURL(old.url);
        return {
          url: r.url,
          note: `Preview of ${r.outcome.included} invoice${r.outcome.included === 1 ? "" : "s"}${ids.length > shown.length ? ` (the first ${shown.length} of ${ids.length})` : ""}. Nothing was issued or logged.`,
        };
      });
    } catch (e) {
      setPreviewError(
        e instanceof InvoiceExportError
          ? e.parsed.message
          : "Could not create the preview.",
      );
      if (e instanceof InvoiceExportError && e.parsed.problems.length) {
        setPreviewError(
          `${e.parsed.message} ${e.parsed.problems
            .slice(0, 3)
            .map(
              (p) => `${p.orderNumber ?? p.invoiceNumber ?? p.id}: ${p.reason}`,
            )
            .join("; ")}`,
        );
      }
    } finally {
      setPreviewBusy(false);
    }
  };

  const run = async () => {
    if (running.current || !canRun) return;
    running.current = true;
    setPhase("running");
    setError(null);
    try {
      const out = await invoiceExportService.download(
        body({
          requestId: requestId.current,
          acknowledgeSkipped: mustAck && ack,
        }),
        format,
        check?.requested ?? 0,
      );
      if (format === "PRINT") printPdfBlob(out.blob);
      else saveBlob(out.blob, out.fileName);
      const text = outcomeText(out.outcome, format);
      setResult(text);
      setPhase("done");
      notify.success(text);
      // invoices may have been issued, and the print history changed
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    } catch (e) {
      requestId.current = newRequestId(); // a failed click may be retried as a new request
      const p = e instanceof InvoiceExportError ? e.parsed : null;
      if (p?.kind === "PROBLEMS") {
        setProblems(p.problems);
        setAck(false);
        setError(
          `${p.message} Review the list below and tick the box to continue.`,
        );
        setPhase("ready");
      } else if (p?.kind === "SELECTION_CHANGED") {
        notify.warning(p.message);
        setCheck((c) =>
          c
            ? { ...c, selectionChanged: true, matching: p.actual ?? c.matching }
            : c,
        );
        setExpected(Number.isFinite(p.actual) ? p.actual : undefined);
        setPhase("ready");
      } else {
        setError(p?.message ?? "Could not export the invoices.");
        setPhase("ready");
      }
    } finally {
      running.current = false;
    }
  };

  const columns = [
    {
      title: source === "ORDERS" ? "Order" : "Invoice",
      key: "ref",
      width: 150,
      render: (_: unknown, r: ExportProblem) =>
        r.orderNumber ?? r.invoiceNumber ?? r.id,
    },
    {
      title: "Problem",
      key: "code",
      width: 170,
      render: (_: unknown, r: ExportProblem) => (
        <Tag color="orange">{problemLabel(r.code)}</Tag>
      ),
    },
    { title: "Why", dataIndex: "reason", key: "reason" },
  ];

  const tpls = templatesFor("INVOICE");
  const paperOptions = templateInfo(sel.templateId).papers.map((p) => ({
    value: p,
    label: PAPER_LABEL[p],
  }));
  const verb =
    format === "PRINT"
      ? "Print"
      : format === "SEPARATE_ZIP"
        ? "Download ZIP"
        : "Download PDF";

  return (
    <Modal
      open={open}
      title={`Export invoices`}
      onCancel={() =>
        phase === "running" ? undefined : onClose(phase === "done")
      }
      mask={{ closable: false }}
      width={760}
      destroyOnHidden
      footer={
        phase === "done" ? (
          <Button type="primary" onClick={() => onClose(true)}>
            Close
          </Button>
        ) : (
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              onClick={() => onClose(false)}
              disabled={phase === "running"}
            >
              Cancel
            </Button>
            <Button
              onClick={showPreview}
              loading={previewBusy}
              disabled={phase !== "ready" || !!tplError}
            >
              Preview
            </Button>
            <Button
              type="primary"
              onClick={run}
              loading={phase === "running"}
              disabled={!canRun}
            >
              {verb}
              {exportable ? ` (${exportable})` : ""}
            </Button>
          </div>
        )
      }
    >
      {phase === "checking" && (
        <div className="flex items-center gap-2 py-6">
          <Spin />{" "}
          <span>
            Checking{" "}
            {selection.allMatching
              ? "every record that matches the filters"
              : "the selected records"}
            …
          </span>
        </div>
      )}

      {check && phase !== "checking" && (
        <div className="space-y-3">
          <p aria-live="polite" className="text-sm">
            <span className="font-semibold">{checkHeadline(check, noun)}</span>
            {check.duplicatesIgnored
              ? ` ${check.duplicatesIgnored} repeated id${check.duplicatesIgnored === 1 ? " was" : "s were"} ignored.`
              : ""}
          </p>
          <p className="text-xs text-text-secondary">
            {selection.allMatching
              ? `All ${check.matching}`
              : `${check.requested} selected`}
            {typeof matchingTotal === "number"
              ? ` · ${matchingTotal} match the current filters`
              : ""}{" "}
            · {exportable} exportable · {check.skipped} not exportable
          </p>

          {check.selectionChanged && (
            <Alert
              type="warning"
              showIcon
              title={`The number of matching ${noun}s changed to ${check.matching}.`}
              description="Orders were added or changed since you opened the list. Review and continue with the new count."
              action={
                <Button
                  size="small"
                  onClick={() => setExpected(check.matching)}
                >
                  Use {check.matching}
                </Button>
              }
            />
          )}

          {problems.length > 0 && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3">
              <p className="mb-2 text-sm font-semibold">
                {problems.length} {problems.length === 1 ? "record" : "records"}{" "}
                will NOT be exported:{" "}
                <span className="font-normal">
                  {groupProblems(problems)
                    .map((g) => `${g.count} ${g.label.toLowerCase()}`)
                    .join(" · ")}
                </span>
              </p>
              <Table<ExportProblem>
                size="small"
                rowKey="id"
                columns={columns as any}
                dataSource={problems}
                pagination={
                  problems.length > 8 ? { pageSize: 8, size: "small" } : false
                }
              />
              <Button
                className="mt-2 mr-3"
                size="small"
                onClick={() =>
                  saveBlob(
                    new Blob([exportProblemsCsv(problems)], {
                      type: "text/csv;charset=utf-8",
                    }),
                    reportFileName("export"),
                  )
                }
              >
                Download list (CSV)
              </Button>
              <Checkbox
                className="mt-2"
                checked={ack}
                onChange={(e) => setAck(e.target.checked)}
              >
                I understand these {problems.length} will be skipped
              </Checkbox>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">
              <span className="mb-1 block font-medium">Invoice template</span>
              <Select
                className="w-full"
                value={sel.templateId}
                onChange={(v) =>
                  setSel(selectTemplate("INVOICE", v as PrintTemplateId))
                }
                options={tpls.map((t) => ({ value: t.id, label: t.label }))}
                disabled={phase === "running"}
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium">Paper</span>
              <Select
                className="w-full"
                value={sel.paper}
                onChange={(v) => setSel({ ...sel, paper: v })}
                options={paperOptions}
                disabled={phase === "running"}
              />
            </label>
          </div>
          <p className="text-xs text-text-secondary">
            {templateInfo(sel.templateId).description}
          </p>

          <div>
            <span className="mb-1 block text-sm font-medium">Output</span>
            <Radio.Group
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              disabled={phase === "running"}
              className="flex flex-col gap-1"
            >
              {allowedFormats.map((f) => (
                <Radio key={f} value={f}>
                  <span className="font-medium">{FORMAT_LABEL[f]}</span>{" "}
                  <span className="text-xs text-text-secondary">
                    {FORMAT_HELP[f]}
                  </span>
                </Radio>
              ))}
            </Radio.Group>
          </div>

          {previewError && (
            <Alert type="warning" showIcon title={previewError} />
          )}
          {preview && (
            <div>
              <p className="mb-1 text-xs text-text-secondary">{preview.note}</p>
              <iframe
                title="Invoice preview"
                src={preview.url}
                className="h-[420px] w-full rounded border border-border-subtle"
              />
            </div>
          )}
        </div>
      )}

      {error && (
        <Alert
          className="mt-3"
          type={phase === "error" ? "error" : "warning"}
          showIcon
          title={error}
        />
      )}
      {phase === "done" && result && (
        <Alert
          className="mt-3"
          type={problems.length ? "warning" : "success"}
          showIcon
          title={result}
        />
      )}
    </Modal>
  );
}
