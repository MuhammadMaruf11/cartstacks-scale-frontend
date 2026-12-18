/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { use, useCallback, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Checkbox,
  Drawer,
  Input,
  Modal,
  Radio,
  Segmented,
  Select,
  Skeleton,
  Table,
  Tag,
  Timeline,
  Tooltip,
} from "antd";
import {
  useNewsletterCampaignDetail,
  useNewsletterRecipients,
  usePauseCampaign,
  useResumeCampaign,
  useRetryFailedRecipients,
} from "@/hooks/useNewsletter";
import {
  useRecipientHistory,
  useResolveUnknownOutcome,
  type UnknownDecision,
} from "@/hooks/useNewsletterSources";
import { useNewsletterAccess } from "@/hooks/useNewsletterAccess";
import { useCampaignLive } from "@/hooks/useCampaignLive";
import {
  isTerminalCampaign,
  overlayRows,
  type Counters,
} from "@/lib/campaignLive";

// Display statuses (see backend recipient-status.ts). ACCEPTED = the provider took the message; it is NOT proof of inbox delivery.
const STATUS_COLOR: Record<string, string> = {
  PENDING: "default",
  SENDING: "processing",
  ACCEPTED: "green",
  FAILED: "error",
  RETRY: "gold",
  UNKNOWN: "orange",
  EXCLUDED: "purple",
};
const STATUS_HELP: Record<string, string> = {
  PENDING: "Waiting to be sent",
  SENDING: "Being handed to the mail provider now",
  ACCEPTED: "Accepted by the mail provider (not proof of inbox delivery)",
  FAILED: "Definitely not sent",
  RETRY: "A temporary failure: a retry is scheduled",
  UNKNOWN:
    "The provider may or may not have the message. Never re-sent automatically",
  EXCLUDED:
    "Deliberately not sent (no consent, unsubscribed, invalid or inactive address)",
};
const SOURCE_LABEL: Record<string, string> = {
  SUBSCRIBER: "Subscriber",
  MANUAL: "Manual bulk",
  CUSTOMER: "Customer",
  PURCHASER: "Order-confirmed",
};
const CAMPAIGN_STATUS_COLOR: Record<string, string> = {
  PENDING: "default",
  PROCESSING: "processing",
  PAUSED: "orange",
  COMPLETED: "green",
  COMPLETED_WITH_ERRORS: "warning",
};
const FILTERS = [
  "ALL",
  "PENDING",
  "SENDING",
  "ACCEPTED",
  "RETRY",
  "FAILED",
  "UNKNOWN",
  "EXCLUDED",
];

const EMPTY: Counters = {
  total: 0,
  eligible: 0,
  excluded: 0,
  pending: 0,
  sending: 0,
  accepted: 0,
  failed: 0,
  retry: 0,
  unknown: 0,
};

export default function NewsletterCampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const qc = useQueryClient();
  const access = useNewsletterAccess();
  const retry = useRetryFailedRecipients(); // before any early return (rules of hooks)
  const pause = usePauseCampaign();
  const resume = useResumeCampaign();

  // server-side pagination / filter / sort
  const [status, setStatus] = useState<string | undefined>();
  const [source, setSource] = useState<string | undefined>();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [sort, setSort] = useState<{ field: any; dir: "asc" | "desc" }>({
    field: "target",
    dir: "asc",
  });
  const [historyFor, setHistoryFor] = useState<string | null>(null);
  const [resolveFor, setResolveFor] = useState<any | null>(null);
  const [grace, setGrace] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { data: campaignRes, isLoading: isCampaignLoading } =
    useNewsletterCampaignDetail(id);
  const campaign = campaignRes?.data ?? campaignRes;

  const recipientsQ = useNewsletterRecipients(id, {
    page,
    limit,
    status,
    source,
    search: search || undefined,
    sort: sort.field,
    dir: sort.dir,
  });
  const recipientsBody = recipientsQ.data?.data?.data
    ? recipientsQ.data.data
    : recipientsQ.data;
  const baseRows: any[] = recipientsBody?.data ?? [];
  const meta = recipientsBody?.meta ?? { total: 0 };

  const reload = useCallback(() => {
    qc.invalidateQueries({ queryKey: ["newsletter-campaigns", id] });
  }, [qc, id]);

  // LIVE (SSE): stays open while the campaign is not finished, plus a short grace period after completion so the
  // last recipient events are still delivered. No polling: reload is event-driven (batch) or after a reconnect.
  const terminalDb = isTerminalCampaign(campaign?.status ?? null);
  const live = useCampaignLive(id, {
    enabled: access.canView && !!campaign && (!terminalDb || grace),
    onRecipientBatch: reload,
    onResync: reload,
  });
  const liveStatus = live.campaignStatus ?? campaign?.status;
  useEffect(() => {
    if (isTerminalCampaign(liveStatus ?? null)) {
      reload(); // final authoritative state
      const t = setTimeout(() => setGrace(false), 4000);
      return () => clearTimeout(t);
    }
    setGrace(true);
  }, [liveStatus, reload]);

  const rows = useMemo(
    () => overlayRows(baseRows, live.updates),
    [baseRows, live.updates],
  );
  const counters: Counters = (live.counters ??
    campaign?.counters ??
    EMPTY) as Counters;

  if (isCampaignLoading || !campaign) {
    return (
      <div className="admin-card">
        <Skeleton active paragraph={{ rows: 6 }} />
      </div>
    );
  }

  const columns: any[] = [
    {
      title: "Recipient",
      key: "target",
      sorter: true,
      sortOrder:
        sort.field === "target"
          ? sort.dir === "asc"
            ? "ascend"
            : "descend"
          : null,
      render: (_: any, r: any) => (
        <span className="break-all">
          {r.name ? `${r.name} · ` : ""}
          {String(r.target).startsWith("skipped:")
            ? "— (no valid address)"
            : r.target}
        </span>
      ),
    },
    {
      title: "Source",
      key: "sourceType",
      sorter: true,
      sortOrder:
        sort.field === "sourceType"
          ? sort.dir === "asc"
            ? "ascend"
            : "descend"
          : null,
      render: (_: any, r: any) => {
        const all: any[] = Array.isArray(r.sources) ? r.sources : [];
        return (
          <Tooltip
            title={
              all.length > 1
                ? `Also found in: ${all.map((s) => SOURCE_LABEL[s.type] ?? s.type).join(", ")}`
                : undefined
            }
          >
            <Tag>
              {r.sourceType
                ? (SOURCE_LABEL[r.sourceType] ?? r.sourceType)
                : "Unknown source"}
              {all.length > 1 ? ` +${all.length - 1}` : ""}
            </Tag>
          </Tooltip>
        );
      },
    },
    {
      title: "Status",
      key: "status",
      sorter: true,
      sortOrder:
        sort.field === "status"
          ? sort.dir === "asc"
            ? "ascend"
            : "descend"
          : null,
      render: (_: any, r: any) => (
        <Tooltip title={STATUS_HELP[r.displayStatus]}>
          <Tag color={STATUS_COLOR[r.displayStatus]}>{r.displayStatus}</Tag>
        </Tooltip>
      ),
    },
    {
      title: "Attempts",
      dataIndex: "attempts",
      key: "attempts",
      width: 90,
      sorter: true,
      sortOrder:
        sort.field === "attempts"
          ? sort.dir === "asc"
            ? "ascend"
            : "descend"
          : null,
    },
    {
      title: "Last update",
      key: "updatedAt",
      sorter: true,
      sortOrder:
        sort.field === "updatedAt"
          ? sort.dir === "asc"
            ? "ascend"
            : "descend"
          : null,
      render: (_: any, r: any) =>
        r.updatedAt ? new Date(r.updatedAt).toLocaleString() : "—",
    },
    {
      title: "Reason / error",
      dataIndex: "failureReason",
      key: "failureReason",
      render: (reason: string | null) =>
        reason ? (
          <Tooltip title={reason}>
            <span className="text-badge-discount text-sm">
              {reason.length > 48 ? `${reason.slice(0, 48)}…` : reason}
            </span>
          </Tooltip>
        ) : (
          "—"
        ),
    },
    ...(access.canViewAudit
      ? [
          {
            title: "",
            key: "history",
            width: 200,
            render: (_: any, r: any) => (
              <span className="flex items-center gap-1">
                <Button
                  size="small"
                  type="link"
                  onClick={() => setHistoryFor(r.id)}
                >
                  History
                </Button>
                {/* resolving needs BOTH view_audit (evidence) and send (possible re-send); the backend enforces both */}
                {access.canSend && r.displayStatus === "UNKNOWN" && (
                  <Button size="small" danger onClick={() => setResolveFor(r)}>
                    Resolve outcome
                  </Button>
                )}
              </span>
            ),
          },
        ]
      : []),
  ];

  const cards: Array<[string, number, string]> = [
    ["Total selected", counters.total, "bg-surface-bg"],
    ["Eligible", counters.eligible, "bg-surface-bg"],
    ["Excluded", counters.excluded, "bg-surface-bg"],
    ["Pending", counters.pending, "bg-badge-flash/10"],
    ["Sending", counters.sending, "bg-primary/10"],
    ["Accepted by provider", counters.accepted, "bg-tertiary/10"],
    ["Retry scheduled", counters.retry, "bg-badge-flash/10"],
    ["Failed", counters.failed, "bg-badge-discount/10"],
    ["Unknown outcome", counters.unknown, "bg-badge-discount/10"],
  ];

  return (
    <div className="space-y-5">
      <div className="admin-page-header">
        <div className="min-w-0 flex-1">
          <h1 className="admin-page-title">
            {campaign.subject}{" "}
            <Tag color={CAMPAIGN_STATUS_COLOR[liveStatus] ?? "default"}>
              {String(liveStatus).replace(/_/g, " ")}
            </Tag>
            {!terminalDb || grace ? (
              <Tag color={live.connected ? "green" : "default"}>
                {live.connected ? "Live" : "Connecting…"}
              </Tag>
            ) : null}
          </h1>
          <p className="admin-page-desc">
            {campaign.channel === "WHATSAPP"
              ? "WhatsApp"
              : campaign.channel === "SMS"
                ? "SMS"
                : "Email"}{" "}
            · created {new Date(campaign.createdAt).toLocaleString()} ·
            &ldquo;Accepted&rdquo; means the provider took the message, not that
            it reached the inbox.
          </p>
          {access.canSend &&
            (liveStatus === "PROCESSING" || liveStatus === "PAUSED") && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {liveStatus === "PROCESSING" ? (
                  <Button
                    loading={pause.isPending}
                    onClick={() => pause.mutate(id)}
                  >
                    Pause sending
                  </Button>
                ) : (
                  <Button
                    type="primary"
                    loading={resume.isPending}
                    onClick={() => resume.mutate(id)}
                  >
                    Resume sending
                  </Button>
                )}
                <span className="text-xs text-text-secondary">
                  {liveStatus === "PAUSED"
                    ? "Paused: nothing more is sent until you resume. Messages already handed to the provider are not recalled."
                    : "Pausing stops further messages at the next safe point. A message already being handed to the provider cannot be recalled."}
                </span>
              </div>
            )}
          {access.canSend &&
            (counters.failed > 0 || counters.unknown > 0) &&
            liveStatus !== "PROCESSING" && (
              <div className="mt-2 flex flex-wrap gap-2">
                {counters.failed > 0 && (
                  <Button
                    loading={retry.isPending}
                    onClick={() => retry.mutate({ id })}
                  >
                    Retry failed messages
                  </Button>
                )}
                {counters.unknown > 0 && (
                  <Button
                    danger
                    onClick={() => {
                      setStatus("UNKNOWN");
                      setPage(1);
                    }}
                  >
                    Review {counters.unknown} unknown-outcome message(s)
                  </Button>
                )}
              </div>
            )}
        </div>

        <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-9">
          {cards.map(([label, n, bg]) => (
            <div key={label} className={`${bg} rounded-lg p-3 text-center`}>
              <p
                className="text-xl font-bold text-text-secondary"
                aria-live="polite"
              >
                {n}
              </p>
              <p className="text-xs text-text-secondary/70">{label}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="admin-card space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <Segmented
            value={status ?? "ALL"}
            onChange={(v) => {
              setStatus(v === "ALL" ? undefined : (v as string));
              setPage(1);
            }}
            options={FILTERS}
          />
          <Select
            allowClear
            placeholder="Source"
            value={source}
            onChange={(v) => {
              setSource(v);
              setPage(1);
            }}
            className="w-44!"
            options={Object.entries(SOURCE_LABEL).map(([value, label]) => ({
              value,
              label,
            }))}
          />
          <Input.Search
            allowClear
            placeholder="Search email or name"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-64!"
          />
        </div>
        <Table
          dataSource={rows}
          columns={columns}
          loading={recipientsQ.isLoading}
          rowKey="id"
          scroll={{ x: "max-content" }}
          pagination={{
            current: page,
            pageSize: limit,
            total: meta.total,
            showSizeChanger: true,
            pageSizeOptions: [25, 50, 100],
            showTotal: (t) => `${t.toLocaleString("en-US")} recipients`,
          }}
          onChange={(p, _f, sorter: any) => {
            if (p.pageSize && p.pageSize !== limit) {
              setLimit(p.pageSize);
              setPage(1);
            } else setPage(p.current ?? 1);
            const s = Array.isArray(sorter) ? sorter[0] : sorter;
            if (s?.columnKey && s.order)
              setSort({
                field: s.columnKey,
                dir: s.order === "ascend" ? "asc" : "desc",
              });
            else if (!s?.order) setSort({ field: "target", dir: "asc" });
          }}
        />
      </div>

      <HistoryDrawer
        campaignId={id}
        recipientId={historyFor}
        onClose={() => setHistoryFor(null)}
      />
      <ResolveUnknownModal
        campaignId={id}
        recipient={resolveFor}
        onClose={() => setResolveFor(null)}
      />
    </div>
  );
}

function HistoryDrawer({
  campaignId,
  recipientId,
  onClose,
}: {
  campaignId: string;
  recipientId: string | null;
  onClose: () => void;
}) {
  const q = useRecipientHistory(campaignId, recipientId);
  const events: any[] = q.data?.data ?? [];
  return (
    <Drawer
      title="Recipient history"
      open={!!recipientId}
      onClose={onClose}
      width={440}
    >
      <p className="mb-3 text-xs text-text-secondary">
        Append-only record of every state change. It contains no message
        content.
      </p>
      <Timeline
        items={events.map((e) => ({
          color:
            e.type === "ACCEPTED" || e.type === "RESOLVED_SENT"
              ? "green"
              : e.type === "FAILED" || e.type === "RESOLVED_NOT_SENT"
                ? "red"
                : e.type === "UNKNOWN_OUTCOME"
                  ? "orange"
                  : "blue",
          children: (
            <div className="text-sm">
              <div>
                <strong>{String(e.type).replace(/_/g, " ")}</strong>
                {e.toStatus ? ` → ${e.toStatus}` : ""}
                {e.attempt ? ` · attempt ${e.attempt}` : ""}
              </div>
              <div className="text-xs text-text-secondary">
                {new Date(e.createdAt).toLocaleString()}
                {e.sourceType
                  ? ` · ${SOURCE_LABEL[e.sourceType] ?? e.sourceType}`
                  : ""}
                {e.actorId
                  ? ` · by admin ${String(e.actorId).slice(0, 8)}`
                  : ""}
              </div>
              {e.reason && <div className="text-xs">{e.reason}</div>}
              {e.providerMessageId && (
                <div className="break-all text-xs text-text-secondary">
                  Provider id: {e.providerMessageId}
                </div>
              )}
            </div>
          ),
        }))}
      />
      {!q.isLoading && events.length === 0 && (
        <p className="text-sm text-text-secondary">
          No history recorded for this recipient (it was created before history
          existed).
        </p>
      )}
    </Drawer>
  );
}

// Administrator review of ONE recipient whose provider outcome is unknown. Nothing is assumed: the admin picks the
// decision, writes the evidence, and a retry needs an explicit duplicate-risk confirmation. The latest history event id
// is sent with the decision so a stale screen is refused by the server (409).
function ResolveUnknownModal({
  campaignId,
  recipient,
  onClose,
}: {
  campaignId: string;
  recipient: any | null;
  onClose: () => void;
}) {
  const open = !!recipient;
  const q = useRecipientHistory(campaignId, recipient?.id ?? null);
  const events: any[] = q.data?.data ?? [];
  const lastEventId: string | null = events.length
    ? String(events[events.length - 1].id)
    : null;
  const resolve = useResolveUnknownOutcome(campaignId);
  const [decision, setDecision] = useState<UnknownDecision | null>(null);
  const [reason, setReason] = useState("");
  const [providerId, setProviderId] = useState("");
  const [confirmRisk, setConfirmRisk] = useState(false);

  useEffect(() => {
    if (open) {
      setDecision(null);
      setReason("");
      setProviderId("");
      setConfirmRisk(false);
    }
  }, [open, recipient?.id]);

  const reasonOk = reason.trim().length >= 10;
  const riskOk = decision !== "RETRY_AT_OWN_RISK" || confirmRisk;
  const canSubmit =
    !!recipient &&
    !!decision &&
    !!lastEventId &&
    reasonOk &&
    riskOk &&
    !q.isFetching;

  const submit = () => {
    if (!recipient || !decision || !lastEventId) return;
    resolve.mutate(
      {
        recipientId: recipient.id,
        decision,
        reason: reason.trim(),
        expectedEventId: lastEventId,
        confirmDuplicateRisk:
          decision === "RETRY_AT_OWN_RISK" ? true : undefined,
        providerMessageId:
          decision === "CONFIRMED_SENT" && providerId.trim()
            ? providerId.trim()
            : undefined,
      },
      { onSuccess: onClose },
    );
  };

  return (
    <Modal
      title="Resolve unknown outcome"
      open={open}
      onCancel={onClose}
      width={560}
      okText={
        decision === "RETRY_AT_OWN_RISK"
          ? "Queue again (may duplicate)"
          : "Record decision"
      }
      okButtonProps={{
        disabled: !canSubmit,
        danger: decision === "RETRY_AT_OWN_RISK",
        loading: resolve.isPending,
      }}
      onOk={submit}
      destroyOnHidden
    >
      {recipient && (
        <div className="space-y-3">
          <p className="break-all text-sm">
            <strong>{recipient.target}</strong>
          </p>
          <Alert
            type="warning"
            showIcon
            title="The mail provider may or may not have accepted this message."
            description="It was never retried automatically. Check the provider log, the mailbox or a bounce, then record what you found. Nothing changes until you confirm."
          />
          <div>
            <div className="mb-1 text-xs font-medium text-text-secondary">
              Latest history (what the server will check against)
            </div>
            <ul className="max-h-32 space-y-1 overflow-auto text-xs">
              {events.slice(-4).map((e) => (
                <li key={String(e.id)}>
                  <strong>{String(e.type).replace(/_/g, " ")}</strong> ·{" "}
                  {new Date(e.createdAt).toLocaleString()}
                  {e.reason ? ` · ${String(e.reason).slice(0, 120)}` : ""}
                </li>
              ))}
              {q.isLoading && <li>Loading…</li>}
            </ul>
          </div>
          <Radio.Group
            value={decision}
            onChange={(e) => setDecision(e.target.value)}
            className="flex flex-col gap-2"
          >
            <Radio value="CONFIRMED_SENT">
              I confirmed it WAS sent / accepted (will not be sent again)
            </Radio>
            <Radio value="CONFIRMED_NOT_SENT">
              I confirmed it was NOT sent (becomes an ordinary failed message
              that can be retried)
            </Radio>
            <Radio value="RETRY_AT_OWN_RISK">
              I have no evidence: queue it again anyway
            </Radio>
          </Radio.Group>
          {decision === "CONFIRMED_SENT" && (
            <Input
              placeholder="Provider message id (optional)"
              value={providerId}
              maxLength={200}
              onChange={(e) => setProviderId(e.target.value)}
            />
          )}
          {decision === "RETRY_AT_OWN_RISK" && (
            <Alert
              type="error"
              showIcon
              title="This can deliver the same email to this person twice."
              description={
                <Checkbox
                  checked={confirmRisk}
                  onChange={(e) => setConfirmRisk(e.target.checked)}
                >
                  I understand and accept the risk of a duplicate
                </Checkbox>
              }
            />
          )}
          <div>
            <Input.TextArea
              rows={3}
              maxLength={400}
              showCount
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Evidence for this decision (at least 10 characters). Do not paste e-mail addresses."
            />
            {!reasonOk && reason.length > 0 && (
              <div className="mt-1 text-xs text-badge-discount">
                Please describe the evidence (at least 10 characters).
              </div>
            )}
          </div>
          <p className="text-xs text-text-secondary">
            Your name, the time, your reason, the previous state and the
            decision are saved in the append-only history.
          </p>
        </div>
      )}
    </Modal>
  );
}
