/* eslint-disable react-hooks/set-state-in-effect */
"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Input,
  Modal,
  Radio,
  Segmented,
  Select,
  Spin,
  Table,
  Tag,
} from "antd";
import { notify } from "@/lib/notify";
import { saveBlob } from "@/lib/saveBlob";
import {
  ORIENTATION_LABEL,
  PAPER_LABEL,
  buildPdfRequest,
  checkHeadline,
  columnsForSwitch,
  columnsProblem,
  defaultColumnsFor,
  fitReport,
  groupColumns,
  layoutInfo,
  newRequestId,
  outcomeText,
  problemLabel,
  selectionText,
  toggleColumn,
  type PdfCheckResult,
  type PdfIntent,
  type PdfLayoutId,
  type PdfOptions,
  type PdfOrientation,
  type PdfPaper,
  type PdfProblem,
  type PdfSelection,
  type PdfSort,
} from "@/lib/orderPdfExport";
import {
  OrderPdfExportError,
  orderPdfExportService,
} from "@/services/orderPdfExportService";
import { printPdfBlob } from "@/services/invoiceExportService";

// PHASE 12CD - the All Orders PDF export dialog. SEPARATE from invoice generation: nothing is issued, no print history is written.
//  1) the layouts and columns come from the server (so the dialog can never offer a column the server would refuse);
//  2) a dry run says how many orders the selection holds and which cannot be exported, and why - nothing is skipped silently;
//  3) the user picks layout, paper, orientation and columns, may PREVIEW the first orders in the real renderer, then
//     downloads or prints. "All matching" always means every order matching the filters, not the page on screen.
//  4) the server re-checks everything on the real run (permissions, internal fields, the matching count).

interface Props {
  open: boolean;
  /** the selected orders, or the current filters ("all matching"); a snapshot is taken when the dialog opens */
  selection: PdfSelection;
  sort?: PdfSort;
  onClose: (exported: boolean) => void;
}

type Phase = "loading" | "ready" | "running" | "done" | "error";

export default function OrderPdfExportModal({
  open,
  selection: liveSelection,
  sort,
  onClose,
}: Props) {
  // The selection as it was when the dialog opened: a list that refetches or re-renders underneath must never change what is exported.
  const [selection, setSelection] = useState<PdfSelection>(liveSelection);
  const [options, setOptions] = useState<PdfOptions | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [error, setError] = useState<string | null>(null);
  const [layout, setLayout] = useState<PdfLayoutId>("COMPACT");
  const [orientation, setOrientation] = useState<PdfOrientation>("portrait");
  const [paper, setPaper] = useState<PdfPaper>("A4");
  const [columns, setColumns] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [groupItems, setGroupItems] = useState(true);
  const [includeTotals, setIncludeTotals] = useState(true);
  const [check, setCheck] = useState<PdfCheckResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [problems, setProblems] = useState<PdfProblem[]>([]);
  const [ack, setAck] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ url: string; note: string } | null>(
    null,
  );
  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  // one id per click: a retry of the same click is recognisable in the logs
  const requestId = useRef<string>(newRequestId());
  const running = useRef(false);
  const checkSeq = useRef(0);

  // ---- 1) layouts + columns from the server
  useEffect(() => {
    if (!open) return;
    let alive = true;
    (async () => {
      try {
        const o = await orderPdfExportService.options();
        if (!alive) return;
        setOptions(o);
        const first = o.layouts[0];
        setLayout(first.id);
        setOrientation(first.defaultOrientation);
        setColumns(defaultColumnsFor(o, first.id));
        setPhase("ready");
      } catch (e) {
        if (!alive) return;
        setError(
          e instanceof OrderPdfExportError
            ? e.parsed.message
            : "Could not load the export options.",
        );
        setPhase("error");
      }
    })();
    return () => {
      alive = false;
    };
  }, [open]);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview.url);
    };
  }, [preview]);

  const info = options ? layoutInfo(options, layout) : null;
  const colProblem = options
    ? columnsProblem(options, layout, columns, paper, orientation)
    : null;
  const fit = options
    ? fitReport(options, layout, columns, paper, orientation)
    : null;

  const body = useCallback(
    (extra: Partial<Parameters<typeof buildPdfRequest>[0]> = {}) =>
      buildPdfRequest({
        selection,
        sort,
        layout,
        orientation,
        paper,
        columns,
        title,
        groupItems,
        includeTotals,
        ...extra,
      }),
    [
      selection,
      sort,
      layout,
      orientation,
      paper,
      columns,
      title,
      groupItems,
      includeTotals,
    ],
  );

  // ---- 2) dry run, whenever what is exported changes (debounced; a stale answer is dropped)
  useEffect(() => {
    if (
      !open ||
      !options ||
      phase === "running" ||
      phase === "done" ||
      colProblem
    )
      return;
    const seq = ++checkSeq.current;
    setChecking(true);
    const t = setTimeout(async () => {
      try {
        const c = await orderPdfExportService.check(body());
        if (seq !== checkSeq.current) return;
        setCheck(c);
        setProblems(c.problems);
        setAck(false);
        setError(null);
      } catch (e) {
        if (seq !== checkSeq.current) return;
        setCheck(null);
        setError(
          e instanceof OrderPdfExportError
            ? e.parsed.message
            : "Could not check the selection.",
        );
      } finally {
        if (seq === checkSeq.current) setChecking(false);
      }
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    open,
    options,
    selection,
    layout,
    orientation,
    paper,
    columns,
    colProblem,
  ]);

  const switchLayout = (id: PdfLayoutId) => {
    if (!options) return;
    setLayout(id);
    setOrientation(layoutInfo(options, id).defaultOrientation);
    setColumns(columnsForSwitch(options, id));
    setPreview(null);
  };

  const exportable = check?.exportable ?? 0;
  const mustAck = problems.length > 0;
  const tooMany =
    !!check && check.mode === "filter" && check.matching > check.maxOrders;
  const canRun =
    phase === "ready" &&
    !checking &&
    !!check &&
    exportable > 0 &&
    !colProblem &&
    !tooMany &&
    !check.selectionChanged &&
    (!mustAck || ack);

  const showPreview = async () => {
    setPreviewBusy(true);
    setPreviewError(null);
    try {
      const r = await orderPdfExportService.preview(
        body({ acknowledgeSkipped: true }),
      );
      setPreview((old) => {
        if (old) URL.revokeObjectURL(old.url);
        return {
          url: r.url,
          note: `Preview of the first ${r.outcome.included} order${r.outcome.included === 1 ? "" : "s"} in this layout. Totals are left out. Nothing was changed.`,
        };
      });
    } catch (e) {
      setPreviewError(
        e instanceof OrderPdfExportError
          ? e.parsed.message
          : "Could not create the preview.",
      );
    } finally {
      setPreviewBusy(false);
    }
  };

  const run = async (intent: PdfIntent) => {
    if (running.current || !canRun) return;
    running.current = true;
    setPhase("running");
    setError(null);
    try {
      const out = await orderPdfExportService.download(
        body({
          intent,
          requestId: requestId.current,
          acknowledgeSkipped: mustAck && ack,
        }),
        check?.requested ?? 0,
      );
      if (intent === "PRINT") printPdfBlob(out.blob);
      else saveBlob(out.blob, out.fileName);
      const text = outcomeText(out.outcome, intent);
      setResult(text);
      setPhase("done");
      notify.success(text);
    } catch (e) {
      requestId.current = newRequestId(); // a failed click may be retried as a new request
      const p = e instanceof OrderPdfExportError ? e.parsed : null;
      if (p?.kind === "PROBLEMS") {
        setProblems(p.problems);
        setAck(false);
        setError(
          `${p.message} Review the list below and tick the box to continue.`,
        );
      } else if (p?.kind === "SELECTION_CHANGED") {
        notify.warning(p.message);
        setCheck((c) =>
          c
            ? { ...c, selectionChanged: true, matching: p.actual ?? c.matching }
            : c,
        );
        setError(p.message);
      } else {
        setError(p?.message ?? "Could not export the orders.");
      }
      setPhase("ready");
    } finally {
      running.current = false;
    }
  };

  const acceptNewCount = () => {
    if (selection.kind === "filter" && check)
      setSelection({ ...selection, matchingTotal: check.matching });
  };

  const columnsTable = [
    {
      title: "Order",
      key: "ref",
      width: 150,
      render: (_: unknown, r: PdfProblem) => r.orderNumber ?? r.id,
    },
    {
      title: "Problem",
      key: "code",
      width: 160,
      render: (_: unknown, r: PdfProblem) => (
        <Tag color="orange">{problemLabel(r.code)}</Tag>
      ),
    },
    { title: "Why", dataIndex: "reason", key: "reason" },
  ];

  const busy = phase === "running";
  return (
    <Modal
      open={open}
      title="Export orders as PDF"
      onCancel={() => (busy ? undefined : onClose(phase === "done"))}
      mask={{ closable: false }}
      width={820}
      destroyOnHidden
      footer={
        phase === "done" ? (
          <Button type="primary" onClick={() => onClose(true)}>
            Close
          </Button>
        ) : (
          <div className="flex flex-wrap justify-end gap-2">
            <Button onClick={() => onClose(false)} disabled={busy}>
              Cancel
            </Button>
            <Button
              onClick={showPreview}
              loading={previewBusy}
              disabled={
                phase !== "ready" || !!colProblem || !check || exportable === 0
              }
            >
              Preview
            </Button>
            <Button
              onClick={() => run("PRINT")}
              disabled={!canRun}
              loading={busy}
            >
              Print
            </Button>
            <Button
              type="primary"
              onClick={() => run("DOWNLOAD")}
              disabled={!canRun}
              loading={busy}
            >
              Download PDF{exportable ? ` (${exportable})` : ""}
            </Button>
          </div>
        )
      }
    >
      {phase === "loading" && (
        <div className="flex items-center gap-2 py-6">
          <Spin /> <span>Loading export options…</span>
        </div>
      )}

      {options && info && phase !== "loading" && (
        <div className="space-y-4">
          <p aria-live="polite" className="text-sm">
            <span className="font-semibold">{selectionText(selection)}</span>
            {checking ? (
              <span className="ml-2 text-text-secondary">
                <Spin size="small" /> checking…
              </span>
            ) : null}
          </p>
          {check && !checking && (
            <p aria-live="polite" className="text-xs text-text-secondary">
              {checkHeadline(check)}
              {check.duplicatesIgnored
                ? ` ${check.duplicatesIgnored} repeated id${check.duplicatesIgnored === 1 ? " was" : "s were"} ignored.`
                : ""}
            </p>
          )}

          {check?.selectionChanged && (
            <Alert
              type="warning"
              showIcon
              title={`The number of matching orders changed to ${check.matching}.`}
              description="Orders were added or changed since you opened the list. Review and continue with the new count."
              action={
                <Button size="small" onClick={acceptNewCount}>
                  Use {check.matching}
                </Button>
              }
            />
          )}

          {problems.length > 0 && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3">
              <p className="mb-2 text-sm font-semibold">
                {problems.length} {problems.length === 1 ? "order" : "orders"}{" "}
                will NOT be exported
              </p>
              <Table<PdfProblem>
                size="small"
                rowKey="id"
                columns={columnsTable as any}
                dataSource={problems}
                pagination={
                  problems.length > 8 ? { pageSize: 8, size: "small" } : false
                }
              />
              <Checkbox
                className="mt-2"
                checked={ack}
                onChange={(e) => setAck(e.target.checked)}
              >
                I understand these {problems.length} will be skipped
              </Checkbox>
            </div>
          )}

          <div>
            <span className="mb-1 block text-sm font-medium">Layout</span>
            <Radio.Group
              value={layout}
              onChange={(e) => switchLayout(e.target.value)}
              disabled={busy}
              className="flex flex-col gap-1"
            >
              {options.layouts.map((l) => (
                <Radio key={l.id} value={l.id}>
                  <span className="font-medium">{l.label}</span>{" "}
                  <span className="text-xs text-text-secondary">
                    {l.description}
                  </span>
                </Radio>
              ))}
            </Radio.Group>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-sm">
              <span className="mb-1 block font-medium">Orientation</span>
              <Segmented
                block
                value={orientation}
                onChange={(v) => setOrientation(v as PdfOrientation)}
                options={options.orientations.map((o) => ({
                  value: o,
                  label: ORIENTATION_LABEL[o],
                }))}
                disabled={busy}
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium">Paper</span>
              <Select
                className="w-full"
                value={paper}
                onChange={(v) => setPaper(v as PdfPaper)}
                options={options.papers.map((p) => ({
                  value: p,
                  label: PAPER_LABEL[p],
                }))}
                disabled={busy}
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium">
                Report title (optional)
              </span>
              <Input
                value={title}
                maxLength={120}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={info.label}
                disabled={busy}
              />
            </label>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-sm font-medium">
                Columns ({columns.length})
              </span>
              <Button
                size="small"
                type="link"
                onClick={() => setColumns(defaultColumnsFor(options, layout))}
                disabled={busy}
              >
                Reset to default
              </Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {groupColumns(info.columns).map((g) => (
                <div
                  key={g.group}
                  className="rounded border border-border-subtle p-2"
                >
                  <p className="mb-1 text-xs font-semibold uppercase text-text-secondary">
                    {g.group}
                    {g.group === "Internal" ? " (needs permission)" : ""}
                  </p>
                  <div className="flex flex-col">
                    {g.columns.map((c) => (
                      <Checkbox
                        key={c.key}
                        checked={
                          columns.includes(c.key) ||
                          info.lockedColumns.includes(c.key)
                        }
                        disabled={busy || info.lockedColumns.includes(c.key)}
                        onChange={() =>
                          setColumns((cur) =>
                            toggleColumn(options, layout, cur, c.key),
                          )
                        }
                      >
                        {c.label}
                        {info.lockedColumns.includes(c.key) ? (
                          <span className="ml-1 text-xs text-text-secondary">
                            (always included)
                          </span>
                        ) : null}
                      </Checkbox>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            {fit && !colProblem && fit.needed > 0 && (
              <p className="mt-1 text-xs text-text-secondary">
                Table width {fit.needed} of {fit.available} pt available.
              </p>
            )}
            {colProblem && (
              <Alert
                className="mt-2"
                type="warning"
                showIcon
                title={colProblem}
              />
            )}
          </div>

          <div className="flex flex-wrap gap-4">
            <Checkbox
              checked={includeTotals}
              onChange={(e) => setIncludeTotals(e.target.checked)}
              disabled={busy}
            >
              Totals row and summary
            </Checkbox>
            {layout === "ITEM_WISE" && (
              <Checkbox
                checked={groupItems}
                onChange={(e) => setGroupItems(e.target.checked)}
                disabled={busy}
              >
                Group lines by product
              </Checkbox>
            )}
          </div>

          {previewError && (
            <Alert type="warning" showIcon title={previewError} />
          )}
          {preview && (
            <div>
              <p className="mb-1 text-xs text-text-secondary">{preview.note}</p>
              <iframe
                title="Order PDF preview"
                src={preview.url}
                className="h-[460px] w-full rounded border border-border-subtle"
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
