/* eslint-disable react-hooks/refs */
/* eslint-disable react-hooks/set-state-in-effect */
"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */

import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Button, Checkbox, Modal, Spin, Table, Tag } from "antd";
import { useQueryClient } from "@tanstack/react-query";
import { notify } from "@/lib/notify";
import { saveBlob } from "@/lib/saveBlob";
import {
  newRequestId,
  type ExportSelection,
  type ExportSource,
} from "@/lib/invoiceExport";
import {
  OUTCOME_COLOR,
  OUTCOME_LABEL,
  alreadySentIds,
  buildSendRequest,
  checkHeadline,
  continuationIds,
  invoiceIdsOf,
  mergeResults,
  problemLabel,
  remapIds,
  reportFileName,
  retryIds,
  sendAlertType,
  sendHeadline,
  sendResultsCsv,
  summarise,
  unknownIds,
  type SendCheckResult,
  type SendResultRow,
} from "@/lib/invoiceSend";
import {
  InvoiceSendError,
  invoiceSendService,
} from "@/services/invoiceSendService";

// PHASE 12CE - ONE "Send invoices" dialog for BOTH pages (All Orders: source ORDERS, Invoice Management: source INVOICES).
//  1) a dry run asks the server what the selection holds: how many can be emailed, which cannot (no address, deleted order ...),
//     what was already sent, and whether email delivery is configured at all (nothing is written or sent);
//  2) the send returns one result per record. "Sent" means the mail server ACCEPTED the message; anything else is shown as it is;
//  3) failed records can be retried, records the time limit did not reach can be continued, a delivery the mail server did not
//     confirm needs an explicit confirmation, and every result list can be downloaded as a CSV report.

interface Props {
  open: boolean;
  source: ExportSource;
  selection: ExportSelection;
  filter: Record<string, unknown>;
  matchingTotal?: number;
  onClose: (changed: boolean) => void;
}

type Phase = "checking" | "ready" | "sending" | "done" | "error";

export default function InvoiceSendModal({
  open,
  source,
  selection,
  filter: liveFilter,
  matchingTotal,
  onClose,
}: Props) {
  const queryClient = useQueryClient();
  const [filter] = useState(liveFilter); // the filters as they were when the dialog opened
  const noun = source === "ORDERS" ? "order" : "invoice";
  const [phase, setPhase] = useState<Phase>("checking");
  const [check, setCheck] = useState<SendCheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expected, setExpected] = useState<number | undefined>(matchingTotal);
  const [resend, setResend] = useState(false);
  const [confirmUnknown, setConfirmUnknown] = useState(false);
  const [rows, setRows] = useState<SendResultRow[]>([]);
  const [busy, setBusy] = useState(false);
  const batchId = useRef<string | undefined>(undefined);
  const running = useRef(false);
  const changed = useRef(false);

  const runCheck = useCallback(async () => {
    setPhase("checking");
    setError(null);
    try {
      const c = await invoiceSendService.check(
        buildSendRequest({
          source,
          selection,
          filter,
          matchingTotal: expected,
        }),
      );
      setCheck(c);
      setPhase("ready");
    } catch (e) {
      setError(
        e instanceof InvoiceSendError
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

  const configured = check?.channel.configured ?? false;
  const canRun =
    phase === "ready" &&
    !!check &&
    check.sendable > 0 &&
    configured &&
    !check.selectionChanged;

  /** One call to the server. `ids` + `asSource` choose the records; the answer is merged into the table. */
  const call = async (opts: {
    ids?: string[];
    asSource?: ExportSource;
    intent?: "SEND" | "RETRY";
    resend?: boolean;
    confirmUnknown?: boolean;
    first?: boolean;
  }) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    const asSource = opts.asSource ?? source;
    try {
      const body = buildSendRequest({
        source: asSource,
        selection: opts.ids
          ? { ids: opts.ids, allMatching: false, filterKey: null }
          : selection,
        filter,
        matchingTotal: opts.ids ? undefined : expected,
        intent: opts.intent,
        resend: opts.resend,
        confirmUnknown: opts.confirmUnknown,
        requestId: newRequestId(), // one id per click: a retried HTTP request can never send twice
        batchId: batchId.current,
      });
      const out = await invoiceSendService.send(body);
      batchId.current = out.summary.batchId;
      changed.current = true;
      let next = out.results;
      if (opts.first) {
        setRows(next);
      } else {
        if (asSource !== source) {
          const map = new Map<string, string>(
            rows
              .filter((r) => r.invoiceId)
              .map((r): [string, string] => [r.invoiceId as string, r.id]),
          );
          next = remapIds(next, map);
        }
        // a follow-up answers only for the records it was about; a row it skipped as "nothing to retry" keeps its earlier result
        setRows((old) =>
          mergeResults(
            old,
            next.filter(
              (r) => !(r.outcome === "SKIPPED" && r.code === "NOT_FAILED"),
            ),
          ),
        );
      }
      setPhase("done");
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["invoice-deliveries"] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    } catch (e) {
      const p = e instanceof InvoiceSendError ? e.parsed : null;
      if (p?.kind === "SELECTION_CHANGED") {
        notify.warning(p.message);
        setCheck((c) =>
          c
            ? { ...c, selectionChanged: true, matching: p.actual ?? c.matching }
            : c,
        );
        setExpected(Number.isFinite(p.actual) ? p.actual : undefined);
        setPhase("ready");
      } else {
        setError(p?.message ?? "Could not send the invoices.");
        setPhase(phase === "sending" ? "ready" : phase);
      }
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  const sendNow = async () => {
    if (!canRun) return;
    setPhase("sending");
    await call({ first: true, resend, confirmUnknown });
  };

  const failed = retryIds(rows);
  const notReached = continuationIds(rows);
  const unknown = unknownIds(rows);
  const already = alreadySentIds(rows);
  const summary = summarise(rows);

  const downloadReport = () =>
    saveBlob(
      new Blob([sendResultsCsv(rows)], { type: "text/csv;charset=utf-8" }),
      reportFileName("send"),
    );
  const downloadHistory = async () => {
    if (!batchId.current) return;
    try {
      saveBlob(
        await invoiceSendService.batchReport(batchId.current),
        reportFileName("send"),
      );
    } catch (e) {
      notify.error(
        e instanceof InvoiceSendError
          ? e.parsed.message
          : "Could not download the delivery history.",
      );
    }
  };

  const resultColumns = [
    {
      title: noun === "order" ? "Order" : "Invoice",
      key: "ref",
      width: 150,
      render: (_: unknown, r: SendResultRow) =>
        r.orderNumber ?? r.invoiceNumber ?? r.id,
    },
    {
      title: "Invoice",
      key: "inv",
      width: 150,
      render: (_: unknown, r: SendResultRow) => r.invoiceNumber ?? "—",
    },
    {
      title: "Result",
      key: "outcome",
      width: 140,
      render: (_: unknown, r: SendResultRow) => (
        <Tag color={OUTCOME_COLOR[r.outcome]}>{OUTCOME_LABEL[r.outcome]}</Tag>
      ),
    },
    {
      title: "To",
      key: "to",
      width: 170,
      render: (_: unknown, r: SendResultRow) => r.recipient ?? "—",
    },
    {
      title: "Details",
      key: "why",
      render: (_: unknown, r: SendResultRow) => (
        <span className="text-xs">
          {r.issuedNow ? "Invoice generated. " : ""}
          {r.reason ?? ""}
          {r.code && r.outcome !== "SENT" ? (
            <span className="text-text-secondary">
              {" "}
              [{problemLabel(r.code)}]
            </span>
          ) : null}
        </span>
      ),
    },
  ];
  const problemColumns = [
    {
      title: noun === "order" ? "Order" : "Invoice",
      key: "ref",
      width: 150,
      render: (_: unknown, r: SendCheckResult["problems"][number]) =>
        r.orderNumber ?? r.invoiceNumber ?? r.id,
    },
    {
      title: "Problem",
      key: "code",
      width: 190,
      render: (_: unknown, r: SendCheckResult["problems"][number]) => (
        <Tag color="orange">{problemLabel(r.code)}</Tag>
      ),
    },
    { title: "Why", dataIndex: "reason", key: "reason" },
  ];

  const done = phase === "done";
  return (
    <Modal
      open={open}
      title="Send invoices by email"
      onCancel={() => (busy ? undefined : onClose(changed.current))}
      mask={{ closable: false }}
      width={860}
      destroyOnHidden
      footer={
        done ? (
          <div className="flex flex-wrap justify-end gap-2">
            <Button onClick={downloadReport}>Download report (CSV)</Button>
            {batchId.current && (
              <Button onClick={() => void downloadHistory()}>
                Delivery history (CSV)
              </Button>
            )}
            {unknown.length > 0 && (
              <Button
                loading={busy}
                onClick={() =>
                  void call({
                    ids: invoiceIdsOf(rows, unknown),
                    asSource: "INVOICES",
                    intent: "RETRY",
                    confirmUnknown: true,
                  })
                }
              >
                Send {unknown.length} again (not confirmed)
              </Button>
            )}
            {already.length > 0 && (
              <Button
                loading={busy}
                onClick={() =>
                  void call({
                    ids: invoiceIdsOf(rows, already),
                    asSource: "INVOICES",
                    resend: true,
                  })
                }
              >
                Send {already.length} again (already sent)
              </Button>
            )}
            {notReached.length > 0 && (
              <Button
                type="primary"
                loading={busy}
                onClick={() => void call({ ids: notReached })}
              >
                Continue ({notReached.length} left)
              </Button>
            )}
            {failed.length > 0 && (
              <Button
                type="primary"
                loading={busy}
                onClick={() =>
                  void call({
                    ids: invoiceIdsOf(rows, failed),
                    asSource: "INVOICES",
                    intent: "RETRY",
                  })
                }
              >
                Retry {failed.length} failed
              </Button>
            )}
            <Button onClick={() => onClose(changed.current)} disabled={busy}>
              Close
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              onClick={() => onClose(false)}
              disabled={phase === "sending"}
            >
              Cancel
            </Button>
            <Button
              type="primary"
              onClick={() => void sendNow()}
              loading={phase === "sending"}
              disabled={!canRun}
            >
              Send{check?.sendable ? ` (${check.sendable})` : ""}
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

      {check && !done && phase !== "checking" && (
        <div className="space-y-3">
          {!configured && (
            <Alert
              type="error"
              showIcon
              title="Email delivery is not configured on the server, so nothing can be sent."
              description={
                check.channel.problems.length
                  ? `Missing: ${check.channel.problems.join("; ")}.`
                  : "Ask whoever manages the server to set the SMTP settings."
              }
            />
          )}
          <p aria-live="polite" className="text-sm font-semibold">
            {checkHeadline(check, noun)}
            {check.duplicatesIgnored ? (
              <span className="font-normal">
                {" "}
                · {check.duplicatesIgnored} repeated id
                {check.duplicatesIgnored === 1 ? " was" : "s were"} ignored
              </span>
            ) : null}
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
          {check.problems.length > 0 && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3">
              <p className="mb-2 text-sm font-semibold">
                {check.problems.length} will NOT be sent (nothing is sent to
                them):
              </p>
              <Table
                size="small"
                rowKey="id"
                columns={problemColumns as any}
                dataSource={check.problems}
                pagination={
                  check.problems.length > 6
                    ? { pageSize: 6, size: "small" }
                    : false
                }
              />
            </div>
          )}
          {check.alreadySent > 0 && (
            <Checkbox
              checked={resend}
              onChange={(e) => setResend(e.target.checked)}
            >
              Send {check.alreadySent}{" "}
              {check.alreadySent === 1 ? "invoice" : "invoices"} again that{" "}
              {check.alreadySent === 1 ? "was" : "were"} already emailed to this
              address
            </Checkbox>
          )}
          {check.unknownBefore > 0 && (
            <div>
              <Checkbox
                checked={confirmUnknown}
                onChange={(e) => setConfirmUnknown(e.target.checked)}
              >
                Send {check.unknownBefore} again whose earlier delivery the mail
                server never confirmed (the customer may receive it twice)
              </Checkbox>
            </div>
          )}
          <p className="text-xs text-text-secondary">
            Each invoice is emailed as a PDF to the customer email on its order.
            Invoices that were already emailed to the same address are not sent
            again unless you tick the box above.
            {check.willIssue
              ? ` ${check.willIssue} invoice${check.willIssue === 1 ? "" : "s"} will be generated first.`
              : ""}
          </p>
        </div>
      )}

      {done && (
        <div className="space-y-3">
          <Alert
            type={sendAlertType(summary)}
            showIcon
            title={sendHeadline(summary)}
            description={
              summary.notAttempted
                ? "The server stops a long send by itself so it never times out. Press Continue to send the rest."
                : undefined
            }
          />
          <Table
            size="small"
            rowKey="id"
            columns={resultColumns as any}
            dataSource={rows}
            pagination={
              rows.length > 10 ? { pageSize: 10, size: "small" } : false
            }
            scroll={{ x: 700 }}
          />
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
    </Modal>
  );
}
