"use client";

import { useState } from "react";
import { Alert, Button, Card, DatePicker, Drawer, Empty, Input, Popconfirm, Select, Space, Statistic, Table, Tag, Timeline } from "antd";
import { ReloadOutlined, SearchOutlined, SettingOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { useIncompleteCheckoutAccess } from "@/hooks/useIncompleteCheckoutAccess";
import {
  useDisableCheckoutRecovery, useIncompleteDetail, useIncompleteList, useIncompleteSettings, useIncompleteStats,
  useRetryCheckoutEmail, useSendCheckoutRecovery,
} from "@/hooks/useIncompleteCheckouts";
import { CHECKOUT_STAGES, STAGE_LABEL, STATE_LABEL, canRetryEmail, emailStatusLabel, reasonLabel, rowActions } from "@/lib/incompleteCheckout";
import { useDebounce } from "@/hooks/useDebounce";
import SettingsModal from "./SettingsModal";

const STATE_COLOR: Record<string, string> = {
  IN_PROGRESS: "blue", ELIGIBLE: "orange", NO_EMAIL: "default", QUEUED: "blue", SENT: "cyan", FAILED: "red",
  COMPLETED: "green", EXPIRED: "default", CLOSED: "default", DISABLED: "default",
};
const EMAIL_COLOR: Record<string, string> = { SENT: "green", FAILED: "red", PENDING: "blue", SENDING: "blue", CANCELLED: "default" };
const money = (n: unknown) => `৳${Number(n ?? 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const when = (d?: string | null) => (d ? dayjs(d).format("DD MMM YYYY, HH:mm") : "—");

export default function IncompleteCheckoutsClient() {
  const { canView, canManage, canSend, isLoading: accessLoading } = useIncompleteCheckoutAccess();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState("");
  const [state, setState] = useState<string>();
  const [stage, setStage] = useState<string>();
  const [range, setRange] = useState<[string, string] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const debounced = useDebounce(search, 400);

  const enabled = !accessLoading && canView;
  const range_ = range ? { dateFrom: range[0], dateTo: range[1] } : {};
  const filters = { page, limit, search: debounced || undefined, state, stage, ...range_ };
  const stats = useIncompleteStats(range_, enabled);
  const list = useIncompleteList(filters, enabled);
  const settings = useIncompleteSettings(enabled);
  const send = useSendCheckoutRecovery();
  const disable = useDisableCheckoutRecovery();
  const retry = useRetryCheckoutEmail();

  if (!accessLoading && !canView) {
    return (
      <div className="admin-card p-4 sm:p-6">
        <Alert type="warning" showIcon title="You don't have permission to view incomplete checkouts." description="Ask a Super Admin to grant the “incomplete_checkouts.view” permission to your role." />
      </div>
    );
  }

  const reset = () => { setSearch(""); setState(undefined); setStage(undefined); setRange(null); setPage(1); };
  const s: any = stats.data;
  const rows: any[] = list.data?.data ?? [];
  const maxEmails = settings.data?.maxEmails ?? 2;

  const cards = [
    { t: "Incomplete checkouts", v: s?.totalAttempts },
    { t: "Eligible now", v: s?.byState?.ELIGIBLE, hint: "Inactive, with an e-mail to contact" },
    { t: "Recovery e-mails sent", v: s?.emailsSent },
    { t: "Recovered", v: s?.recovered },
    { t: "Conversion rate", v: s?.conversionRate, suffix: "%", hint: `of ${s?.emailedAttempts ?? 0} e-mailed checkouts` },
    { t: "Recovered order value", v: s ? money(s.recoveredValue) : undefined, hint: "Net of cancelled, returned and refunded orders" },
  ];

  return (
    <div className="space-y-4">
      {settings.data && !settings.data.enabled && (
        <Alert type="info" showIcon title="Incomplete-checkout recovery is switched off." description="Nothing is tracked or e-mailed until it is enabled in Settings." />
      )}
      {(s?.emailsUnknownOutcome ?? 0) > 0 && (
        <Alert type="warning" showIcon title={`${s.emailsUnknownOutcome} e-mail(s) have an unknown delivery outcome.`}
          description="They may already have been delivered, so they are never re-sent automatically and cannot be retried or re-sent from here." />
      )}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {cards.map((c) => (
          <Card key={c.t} size="small" loading={stats.isLoading}>
            <Statistic title={c.t} value={c.v ?? 0} suffix={c.suffix} />
            {c.hint && <div className="text-xs text-text-muted mt-1">{c.hint}</div>}
          </Card>
        ))}
      </div>

      <div className="bg-surface-bg p-4 rounded-xl border border-border-subtle grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-center">
        <Input placeholder="Customer name, e-mail or phone" prefix={<SearchOutlined />} value={search} allowClear onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        <Select allowClear placeholder="State" value={state} onChange={(v) => { setState(v); setPage(1); }}
          options={Object.entries(STATE_LABEL).map(([value, label]) => ({ value, label }))} />
        <Select allowClear placeholder="Stage reached" value={stage} onChange={(v) => { setStage(v); setPage(1); }}
          options={CHECKOUT_STAGES.map((value) => ({ value, label: STAGE_LABEL[value] }))} />
        <DatePicker.RangePicker className="w-full"
          value={range ? [dayjs(range[0]), dayjs(range[1])] : null}
          onChange={(v) => { setRange(v && v[0] && v[1] ? [v[0].format("YYYY-MM-DD"), v[1].format("YYYY-MM-DD")] : null); setPage(1); }} />
        <Space className="lg:col-span-4 justify-end flex-wrap">
          <Button icon={<ReloadOutlined />} onClick={reset}>Reset</Button>
          {canManage && <Button type="primary" icon={<SettingOutlined />} onClick={() => setShowSettings(true)}>Settings</Button>}
        </Space>
      </div>

      <Table
        rowKey="id"
        loading={list.isLoading || list.isFetching}
        dataSource={rows}
        scroll={{ x: 1000 }}
        locale={{ emptyText: <Empty description="No incomplete checkouts match" /> }}
        pagination={{ current: page, pageSize: limit, total: list.data?.meta?.total ?? 0, showSizeChanger: true, pageSizeOptions: [10, 20, 50, 100],
          onChange: (p, l) => { setPage(p); setLimit(l); } }}
        columns={[
          { title: "Customer", render: (_: unknown, r: any) => (
              <div>
                <div className="font-medium">{r.customer?.name ?? (r.contact?.kind === "guest" ? "Guest" : "—")}</div>
                <div className="text-xs text-text-muted">{r.contact?.email ?? r.contact?.phone ?? "—"}</div>
              </div>) },
          { title: "Stage", width: 190, render: (_: unknown, r: any) => STAGE_LABEL[r.stage] ?? r.stage },
          { title: "Items", width: 80, render: (_: unknown, r: any) => r.itemCount },
          { title: "Value", width: 110, render: (_: unknown, r: any) => money(r.cartValue) },
          { title: "Last activity", width: 160, render: (_: unknown, r: any) => when(r.lastActivityAt) },
          { title: "State", width: 170, render: (_: unknown, r: any) => (
              <div>
                <Tag color={STATE_COLOR[r.state]}>{STATE_LABEL[r.state] ?? r.state}</Tag>
                {r.recoveredAt && <Tag color="green">Recovered</Tag>}
                {r.closedReason && <div className="text-xs text-text-muted">{reasonLabel(r.closedReason)}</div>}
              </div>) },
          { title: "E-mails", width: 150, render: (_: unknown, r: any) => (
              <div>{r.emailsSent} sent{r.latestEmail && <div><Tag color={r.latestEmail.outcomeUnknown ? "orange" : EMAIL_COLOR[r.latestEmail.status]}>{emailStatusLabel(r.latestEmail.status, r.latestEmail.outcomeUnknown)}</Tag></div>}</div>) },
          { title: "Actions", width: 270, render: (_: unknown, r: any) => {
              const a = rowActions({ status: r.status, emailsSent: r.emailsSent, latestEmailStatus: r.latestEmail?.status, latestEmailOutcomeUnknown: r.latestEmail?.outcomeUnknown }, { canSend, canManage, maxEmails });
              return (
                <Space wrap>
                  <Button size="small" onClick={() => setOpenId(r.id)}>View</Button>
                  {a.send && (
                    <Popconfirm title="Send a recovery e-mail now?" description="Eligibility, consent and activity are checked again before it is sent." onConfirm={() => send.mutate(r.id)}>
                      <Button size="small" type="primary" loading={send.isPending && send.variables === r.id}>Send</Button>
                    </Popconfirm>
                  )}
                  {a.retry && <Button size="small" loading={retry.isPending} onClick={() => retry.mutate(r.latestEmail.id)}>Retry</Button>}
                  {a.unknownWarning && <Tag color="orange">Delivery unknown: no resend</Tag>}
                  {a.disable && (
                    <Popconfirm title="Stop recovery for this checkout?" description="No more recovery e-mails will be sent for it." okButtonProps={{ danger: true }} onConfirm={() => disable.mutate(r.id)}>
                      <Button size="small" danger>Disable</Button>
                    </Popconfirm>
                  )}
                </Space>
              );
            } },
        ]}
      />

      <DetailDrawer id={openId} onClose={() => setOpenId(null)} canManage={canManage} onRetry={(id) => retry.mutate(id)} />
      {canManage && <SettingsModal open={showSettings} onClose={() => setShowSettings(false)} />}
    </div>
  );
}

function DetailDrawer({ id, onClose, canManage, onRetry }: { id: string | null; onClose: () => void; canManage: boolean; onRetry: (emailId: string) => void }) {
  const q = useIncompleteDetail(id);
  const d: any = q.data;
  return (
    <Drawer open={!!id} onClose={onClose} width={520} title="Incomplete checkout" loading={q.isLoading}>
      {d && (
        <div className="space-y-5">
          <div>
            <div className="font-medium">{d.customer?.name ?? (d.contact?.kind === "guest" ? "Guest" : "—")}</div>
            <div className="text-sm text-text-muted">{d.contact?.email ?? "—"}{d.contact?.phone ? ` · ${d.contact.phone}` : ""}</div>
            <div className="mt-2"><Tag color={STATE_COLOR[d.state]}>{STATE_LABEL[d.state] ?? d.state}</Tag>{d.closedReason && <span className="text-xs text-text-muted">{reasonLabel(d.closedReason)}</span>}</div>
            <div className="text-xs text-text-muted mt-1">
              {STAGE_LABEL[d.stage] ?? d.stage} · started {when(d.startedAt)} · last activity {when(d.lastActivityAt)} · estimated value {money(d.cartValue)}
            </div>
            {d.order && <div className="text-sm mt-2">{d.recoveredAt ? "Recovered by" : "Completed by"} order <b>{d.order.orderNumber}</b> ({money(d.order.total)})</div>}
          </div>
          <div>
            <div className="font-medium mb-1">Items in checkout</div>
            <ul className="list-disc pl-5 text-sm">{(d.items ?? []).map((l: any, i: number) => <li key={i}>{l.name} × {l.quantity}</li>)}</ul>
          </div>
          <div>
            <div className="font-medium mb-2">E-mail history</div>
            {d.emails?.length ? (
              <Timeline items={d.emails.map((e: any) => ({
                color: EMAIL_COLOR[e.status] === "green" ? "green" : EMAIL_COLOR[e.status] === "red" ? "red" : "blue",
                children: (
                  <div className="text-sm">
                    <b>#{e.sequence}</b> {e.trigger === "manual" ? "(manual)" : "(automatic)"} <Tag color={e.outcomeUnknown ? "orange" : EMAIL_COLOR[e.status]}>{emailStatusLabel(e.status, e.outcomeUnknown)}</Tag>
                    <div className="text-xs text-text-muted">
                      {e.sentAt ? `Sent ${when(e.sentAt)}` : `Queued ${when(e.createdAt)}`}
                      {e.openedAt ? ` · link opened ${when(e.openedAt)} (may be an e-mail scanner)` : ""}{e.redeemedAt ? ` · checkout restored ${when(e.redeemedAt)}` : ""}
                    </div>
                    {e.lastError && <div className="text-xs text-text-muted">{reasonLabel(e.lastError)}</div>}
                    {e.status === "FAILED" && e.outcomeUnknown && (
                      <div className="text-xs text-warning">Warning: this e-mail may already have been delivered, so it is not sent again and cannot be retried.</div>
                    )}
                    {canRetryEmail(e, d.status, canManage) && <Button size="small" className="mt-1" onClick={() => onRetry(e.id)}>Retry</Button>}
                  </div>
                ),
              }))} />
            ) : <div className="text-sm text-text-muted">No recovery e-mail yet.</div>}
          </div>
        </div>
      )}
    </Drawer>
  );
}
