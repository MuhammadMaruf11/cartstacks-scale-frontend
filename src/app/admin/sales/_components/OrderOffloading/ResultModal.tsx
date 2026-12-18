/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Alert, Modal, Table, Tag } from "antd";
import { reasonLabel, resultHeadline, type OutcomeRow } from "@/lib/orderOffloading";

const COLOR: Record<string, string> = { OFFLOADED: "green", EXPORTED: "blue", RESTORED: "cyan", SKIPPED: "orange", FAILED: "red" };

/** Exact per-order result of an export / offload / restore (nothing is summarised away). */
export default function ResultModal({ result, kind, onClose }: { result: any | null; kind: "create" | "restore"; onClose: () => void }) {
  if (!result) return null;
  const head = resultHeadline(kind, result);
  const rows: OutcomeRow[] = result.orders ?? [];
  return (
    <Modal open onCancel={onClose} onOk={onClose} cancelButtonProps={{ style: { display: "none" } }} okText="Close" width={820} title={kind === "restore" ? "Restore result" : "Export / offload result"}>
      <Alert type={head.type} showIcon title={head.text} className="mb-3" />
      {result.packageCode && <p className="mb-2 text-sm">Package: <b className="font-mono">{result.packageCode}</b></p>}
      {result.aborted?.verify?.errors?.length > 0 && (
        <ul className="mb-3 list-disc pl-5 text-sm text-red-600">{result.aborted.verify.errors.slice(0, 8).map((x: any, i: number) => <li key={i}>{x.message}</li>)}</ul>
      )}
      <Table
        size="small"
        rowKey={(r: OutcomeRow) => `${r.orderId}-${r.outcome}`}
        dataSource={rows}
        pagination={rows.length > 15 ? { pageSize: 15 } : false}
        scroll={{ x: "max-content" }}
        columns={[
          { title: "Order", dataIndex: "orderNumber", render: (v: string | null, r: OutcomeRow) => v ?? <span className="font-mono text-xs">{r.orderId}</span> },
          { title: "Result", dataIndex: "outcome", render: (v: string, r: OutcomeRow) => <Tag color={COLOR[v] ?? "default"}>{v === "SKIPPED" || v === "FAILED" ? `${v[0]}${v.slice(1).toLowerCase()}${r.code ? ` · ${reasonLabel(r.code)}` : ""}` : `${v[0]}${v.slice(1).toLowerCase()}`}</Tag> },
          {
            title: "Details",
            render: (_: unknown, r: OutcomeRow) => (
              <div className="max-w-md text-xs">
                {r.message}
                {r.warnings?.map((w, i) => <div key={i} className="text-orange-600">{w}</div>)}
              </div>
            ),
          },
        ]}
      />
    </Modal>
  );
}
