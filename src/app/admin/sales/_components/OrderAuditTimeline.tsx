/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Alert, Tag, Timeline } from "antd";
import { useOrderAuditEvents } from "@/hooks/useOrders";
import { usePermissions } from "@/hooks/usePermissions";
import {
  invoiceKeptLine,
  overrideHistoryLabel,
} from "@/lib/processingOverride";
import {
  actorLabel,
  changeLines,
  detailWithheld,
  eventLabel,
  sourceLabel,
  type AuditEvent,
} from "@/lib/orderAudit";

// PHASE 11EI — who changed what, when, and from where. Holders of `orders.audit` see old → new values (customer/address
// values are masked by the server); everyone with `orders.view` sees the same events without that detail.
export default function OrderAuditTimeline({ orderId }: { orderId: string }) {
  const { hasPermission } = usePermissions() as {
    hasPermission: (k: string) => boolean;
  };
  const full = hasPermission("orders.audit");
  const q = useOrderAuditEvents(orderId, full);
  const events: AuditEvent[] = ((q.data as any)?.data ??
    q.data ??
    []) as AuditEvent[];

  return (
    <div className="admin-card print:hidden">
      <h2 className="admin-section-title">Audit trail</h2>
      {q.isError ? (
        <Alert type="error" showIcon title="Could not load the audit trail" />
      ) : events.length === 0 ? (
        <p className="text-sm text-text-secondary/70">
          {q.isLoading
            ? "Loading…"
            : "No audit events recorded for this order."}
        </p>
      ) : (
        <Timeline
          items={events.map((ev) => {
            const lines = changeLines(ev);
            const src = sourceLabel(ev);
            const ovLabel = overrideHistoryLabel(ev);
            const keptLine = invoiceKeptLine(ev);
            return {
              content: (
                <div className="text-sm">
                  <p className="font-medium">
                    {eventLabel(ev.type)}{" "}
                    {ovLabel && (
                      <Tag color="red" className="ml-1">
                        {ovLabel}
                      </Tag>
                    )}{" "}
                    {src && <Tag className="ml-1">{src}</Tag>}
                  </p>
                  {lines.map((l) => (
                    <p key={l} className="text-text-secondary">
                      {l}
                    </p>
                  ))}
                  {keptLine && (
                    <p className="text-text-secondary">{keptLine}</p>
                  )}
                  {ev.note && (
                    <p className="text-text-secondary">“{ev.note}”</p>
                  )}
                  {!full && detailWithheld(ev) && (
                    <p className="text-xs text-text-secondary/70">
                      Old/new values need the “orders.audit” permission.
                    </p>
                  )}
                  <p className="text-xs text-text-secondary/70">
                    {new Date(ev.createdAt).toLocaleString()} · {actorLabel(ev)}
                  </p>
                </div>
              ),
            };
          })}
        />
      )}
    </div>
  );
}
