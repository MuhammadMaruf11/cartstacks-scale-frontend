"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Alert, Button, Modal, Spin, Table, Tag } from "antd";
import { apiErrorMessage } from "@/lib/apiError";
import { verdictFor } from "@/lib/bulkSelection";
import type { BulkItemResult, BulkResult } from "@/services/bulkService";

interface BulkReviewModalProps {
  open: boolean;
  title: string;
  /** What will happen, in plain words (shown above the review). */
  description: string;
  confirmLabel: string;
  noun: string;
  destructive?: boolean;
  /** Extra content under the description (e.g. a reason field). */
  extra?: ReactNode;
  /** Wording for the outcome (default "updated" / "will change"). */
  doneVerb?: string;
  previewVerb?: string;
  /** dryRun=true call: validates and reports; writes nothing. */
  preview: () => Promise<BulkResult>;
  /** The real call. Invoked at most once per opening. */
  apply: () => Promise<BulkResult>;
  /** applied=true when the real call ran (caller clears the selection). */
  onClose: (applied: boolean) => void;
}

type Phase = "previewing" | "review" | "applying" | "done" | "error";

const TAG: Record<string, string> = {
  updated: "green",
  unchanged: "default",
  skipped: "gold",
  failed: "red",
};

export default function BulkReviewModal({
  open,
  title,
  description,
  confirmLabel,
  noun,
  destructive,
  extra,
  doneVerb = "updated",
  previewVerb = "will change",
  preview,
  apply,
  onClose,
}: BulkReviewModalProps) {
  const [phase, setPhase] = useState<Phase>("previewing");
  const [result, setResult] = useState<BulkResult | null>(null);
  const [error, setError] = useState<string>("");
  const started = useRef(false); // guards StrictMode / re-render double-invocation
  const applying = useRef(false); // guards double-click on the confirm button

  useEffect(() => {
    if (!open) {
      started.current = false;
      applying.current = false;
      return;
    }
    if (started.current) return;
    started.current = true;
    setPhase("previewing");
    setResult(null);
    setError("");
    preview()
      .then((r) => {
        setResult(r);
        setPhase("review");
      })
      .catch((e: any) => {
        setError(apiErrorMessage(e, "Could not prepare the review"));
        setPhase("error");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const runApply = async () => {
    if (applying.current) return;
    applying.current = true;
    setPhase("applying");
    try {
      const r = await apply();
      setResult(r);
      setPhase("done");
    } catch (e: any) {
      // The request itself failed (network / 4xx for the whole request): nothing
      // is known to have changed; say so and let the admin retry from a fresh review.
      setError(apiErrorMessage(e, "The bulk action failed"));
      setPhase("error");
    }
  };

  const s = result?.summary;
  const canApply = phase === "review" && !!s && s.updated > 0;
  const verdict = s ? verdictFor(s) : "nothing";

  const columns = [
    {
      title: noun[0].toUpperCase() + noun.slice(1),
      key: "label",
      render: (_: unknown, r: BulkItemResult) => r.label ?? r.id,
    },
    {
      title: "Result",
      key: "outcome",
      width: 110,
      render: (_: unknown, r: BulkItemResult) => (
        <Tag color={TAG[r.outcome]}>
          {phase === "review" && r.outcome === "updated"
            ? previewVerb
            : r.outcome === "updated" ? doneVerb : r.outcome}
        </Tag>
      ),
    },
    {
      title: "Details",
      key: "d",
      render: (_: unknown, r: BulkItemResult) =>
        r.reason ?? (r.from && r.to ? `${r.from} → ${r.to}` : ""),
    },
  ];

  return (
    <Modal
      open={open}
      title={title}
      width={720}
      mask={{ closable: false }}
      closable={phase !== "applying"}
      keyboard={phase !== "applying"}
      onCancel={() => phase !== "applying" && onClose(phase === "done")}
      footer={
        phase === "done" || phase === "error" ? (
          <Button type="primary" onClick={() => onClose(phase === "done")}>
            Close
          </Button>
        ) : (
          <>
            <Button
              onClick={() => onClose(false)}
              disabled={phase === "applying"}
            >
              Cancel
            </Button>
            <Button
              type="primary"
              danger={destructive}
              disabled={!canApply}
              loading={phase === "applying"}
              onClick={runApply}
            >
              {confirmLabel}
              {s && s.updated > 0
                ? ` (${s.updated} ${noun}${s.updated === 1 ? "" : "s"})`
                : ""}
            </Button>
          </>
        )
      }
    >
      <p className="mb-3 text-sm text-text-secondary">{description}</p>
      {extra && (phase === "review" || phase === "previewing") && <div className="mb-3">{extra}</div>}

      {phase === "previewing" && (
        <div className="flex items-center gap-2 py-6" role="status">
          <Spin /> Checking each {noun} against its current state…
        </div>
      )}

      {phase === "error" && <Alert type="error" showIcon title={error} />}

      {s &&
        (phase === "review" || phase === "applying" || phase === "done") && (
          <>
            <div aria-live="polite">
              {phase === "review" && (
                <Alert
                  type={s.updated > 0 ? "info" : "warning"}
                  showIcon
                  className="mb-3"
                  title={
                    s.updated > 0
                      ? `Review: ${s.updated} ${previewVerb}, ${s.unchanged} already correct, ${s.skipped} will be skipped, ${s.failed} cannot be processed. Nothing has been changed yet.`
                      : `Nothing can be changed: ${s.unchanged} already correct, ${s.skipped} skipped, ${s.failed} not processable.`
                  }
                />
              )}
              {phase === "done" && (
                <Alert
                  type={
                    verdict === "success"
                      ? "success"
                      : verdict === "partial"
                        ? "warning"
                        : "error"
                  }
                  showIcon
                  className="mb-3"
                  title={
                    verdict === "success"
                      ? `Done: ${s.updated} ${doneVerb}${s.unchanged ? `, ${s.unchanged} already correct` : ""}.`
                      : verdict === "partial"
                        ? `Partially completed: ${s.updated} ${doneVerb}, ${s.unchanged} unchanged, ${s.skipped} skipped, ${s.failed} failed. See details below.`
                        : `No ${noun} was changed: ${s.skipped} skipped, ${s.failed} failed.`
                  }
                />
              )}
              {result && result.duplicatesIgnored > 0 && (
                <p className="mb-2 text-xs text-text-secondary/80">
                  {result.duplicatesIgnored} duplicate selection(s) were
                  ignored.
                </p>
              )}
            </div>
            <Table
              size="small"
              rowKey="id"
              columns={columns as any}
              dataSource={result?.results ?? []}
              pagination={
                (result?.results.length ?? 0) > 10
                  ? { pageSize: 10, size: "small" }
                  : false
              }
              scroll={{ x: 480 }}
            />
          </>
        )}
    </Modal>
  );
}
