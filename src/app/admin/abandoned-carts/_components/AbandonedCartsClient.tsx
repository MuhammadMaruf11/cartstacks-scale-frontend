"use client";

import { useState } from "react";
import { Alert, Button, Card, DatePicker, Drawer, Empty, Input, Popconfirm, Select, Space, Statistic, Table, Tag, Timeline } from "antd";
import { ReloadOutlined, SearchOutlined, SettingOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { useAbandonedCartAccess } from "@/hooks/useAbandonedCartAccess";
import {
  useAbandonedDetail, useAbandonedList, useAbandonedSettings, useAbandonedStats,
  useDisableRecovery, useRetryRecoveryEmail, useSendRecovery,
} from "@/hooks/useAbandonedCarts";
import { RECOVERY_STATUS_LABEL, canRetryEmail, emailStatusLabel, reasonLabel, rowActions } from "@/lib/abandonedCart";
import { useDebounce } from "@/hooks/useDebounce";
import SettingsModal from "./SettingsModal";

const STATUS_COLOR: Record<string, string> = { ABANDONED: "orange", RECOVERED: "green", DISABLED: "default", CLOSED: "default" };
const EMAIL_COLOR: Record<string, string> = { SENT: "green", FAILED: "red", PENDING: "blue", SENDING: "blue", CANCELLED: "default" };
const money = (n: unknown) => `৳${Number(n ?? 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const when = (d?: string | null) => (d ? dayjs(d).format("DD MMM YYYY, HH:mm") : "—");

export default function AbandonedCartsClient() {
  const { canView, canManage, canSend, isLoading: accessLoading } = useAbandonedCartAccess();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [customer, setCustomer] = useState("");
  const [status, setStatus] = useState<string>();
  const [emailSent, setEmailSent] = useState<"yes" | "no">();
  const [recovered, setRecovered] = useState<"yes" | "no">();
  const [range, setRange] = useState<[string, string] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const debounced = useDebounce(customer, 400);

  const enabled = !accessLoading && canView;
  const range_ = range ? { dateFrom: range[0], dateTo: range[1] } : {};
  const filters = { page, limit, customer: debounced || undefined, status, emailSent, recovered, ...range_ };
  const stats = useAbandonedStats(range_, enabled);
  const list = useAbandonedList(filters, enabled);
  const settings = useAbandonedSettings(enabled);
  const send = useSendRecovery();
  const disable = useDisableRecovery();
  const retry = useRetryRecoveryEmail();

  if (!accessLoading && !canView) {
    return (
      <div className="admin-card p-4 sm:p-6">
        <Alert type="warning" showIcon title="You don't have permission to view abandoned carts." description="Ask a Super Admin to grant the “abandoned_carts.view” permission to your role." />
      </div>
    );
  }

  const reset = () => { setCustomer(""); setStatus(undefined); setEmailSent(undefined); setRecovered(undefined); setRange(null); setPage(1); };
  const s: any = stats.data;
  const rows: any[] = list.data?.data ?? [];
  const maxEmails = settings.data?.maxEmails ?? 2;

  const cards = [
    { t: "Abandoned carts", v: s?.totalAbandoned },
    { t: "Recoverable now", v: s?.recoverable, hint: "Opted-in customers who can be e-mailed" },
    { t: "Recovery e-mails sent", v: s?.emailsSent },
    { t: "Recovered carts", v: s?.recovered },
    { t: "Conversion rate", v: s?.conversionRate, suffix: "%", hint: `of ${s?.emailedCarts ?? 0} e-mailed carts` },
    { t: "Recovered order value", v: s ? money(s.recoveredValue) : undefined, hint: "Net of cancelled, returned and refunded orders" },
  ];

  return (
    <div className="space-y-4">
      {settings.data && !settings.data.enabled && (
        <Alert type="info" showIcon title="Abandoned-cart recovery is switched off." description="Nothing is detected or e-mailed until it is enabled in Settings." />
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
        <Input placeholder="Customer name, e-mail or phone" prefix={<SearchOutlined />} value={customer} allowClear onChange={(e) => { setCustomer(e.target.value); setPage(1); }} />
        <Select allowClear placeholder="Recovery status" value={status} onChange={(v) => { setStatus(v); setPage(1); }}
          options={Object.entries(RECOVERY_STATUS_LABEL).map(([value, label]) => ({ value, label }))} />
        <Select allowClear placeholder="E-mail sent?" value={emailSent} onChange={(v) => { setEmailSent(v); setPage(1); }}
          options={[{ value: "yes", label: "E-mail sent" }, { value: "no", label: "Not e-mailed" }]} />
        <Select allowClear placeholder="Recovered?" value={recovered} onChange={(v) => { setRecovered(v); setPage(1); }}
          options={[{ value: "yes", label: "Recovered" }, { value: "no", label: "Not recovered" }]} />
        <DatePicker.RangePicker className="w-full lg:col-span-2"
          value={range ? [dayjs(range[0]), dayjs(range[1])] : null}
          onChange={(v) => { setRange(v && v[0] && v[1] ? [v[0].format("YYYY-MM-DD"), v[1].format("YYYY-MM-DD")] : null); setPage(1); }} />
        <Space className="lg:col-span-2 justify-end flex-wrap">
          <Button icon={<ReloadOutlined />} onClick={reset}>Reset</Button>
          {canManage && <Button type="primary" icon={<SettingOutlined />} onClick={() => setShowSettings(true)}>Settings</Button>}
        </Space>
      </div>

      <Table
        rowKey="id"
        loading={list.isLoading || list.isFetching}
        dataSource={rows}
        scroll={{ x: 900 }}
        locale={{ emptyText: <Empty description="No abandoned carts match" /> }}
        pagination={{ current: page, pageSize: limit, total: list.data?.meta?.total ?? 0, showSizeChanger: true, pageSizeOptions: [10, 20, 50, 100],
          onChange: (p, l) => { setPage(p); setLimit(l); } }}
        columns={[
          { title: "Customer", render: (_: unknown, r: any) => (<div><div className="font-medium">{r.customer?.name ?? "—"}</div><div className="text-xs text-text-muted">{r.customer?.email}</div></div>) },
          { title: "Items", width: 90, render: (_: unknown, r: any) => r.itemCount },
          { title: "Cart value", width: 110, render: (_: unknown, r: any) => money(r.cartValue) },
          { title: "Abandoned", width: 160, render: (_: unknown, r: any) => when(r.abandonedAt) },
          { title: "Status", width: 150, render: (_: unknown, r: any) => (<div><Tag color={STATUS_COLOR[r.status]}>{RECOVERY_STATUS_LABEL[r.status] ?? r.status}</Tag>{r.closedReason && <div className="text-xs text-text-muted">{reasonLabel(r.closedReason)}</div>}</div>) },
          { title: "E-mails", width: 150, render: (_: unknown, r: any) => (<div>{r.emailsSent} sent{r.emails?.[0] && <div><Tag color={r.emails[0].outcomeUnknown ? "orange" : EMAIL_COLOR[r.emails[0].status]}>{emailStatusLabel(r.emails[0].status, r.emails[0].outcomeUnknown)}</Tag></div>}</div>) },
          { title: "Actions", width: 260, render: (_: unknown, r: any) => {
              const a = rowActions({ status: r.status, emailsSent: r.emailsSent, latestEmailStatus: r.emails?.[0]?.status, latestEmailOutcomeUnknown: r.emails?.[0]?.outcomeUnknown }, { canSend, canManage, maxEmails });
              return (
                <Space wrap>
                  <Button size="small" onClick={() => setOpenId(r.id)}>View</Button>
                  {a.send && (
                    <Popconfirm title="Send a recovery e-mail now?" description="Eligibility and consent are checked again before it is sent." onConfirm={() => send.mutate(r.id)}>
                      <Button size="small" type="primary" loading={send.isPending && send.variables === r.id}>Send</Button>
                    </Popconfirm>
                  )}
                  {a.retry && <Button size="small" loading={retry.isPending} onClick={() => retry.mutate(r.emails[0].id)}>Retry</Button>}
                  {a.disable && (
                    <Popconfirm title="Stop recovery for this cart?" description="No more recovery e-mails will be sent for it." okButtonProps={{ danger: true }} onConfirm={() => disable.mutate(r.id)}>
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
  const q = useAbandonedDetail(id);
  const d: any = q.data;
  return (
    <Drawer open={!!id} onClose={onClose} width={520} title="Abandoned cart" loading={q.isLoading}>
      {d && (
        <div className="space-y-5">
          <div>
            <div className="font-medium">{d.customer?.name}</div>
            <div className="text-sm text-text-muted">{d.customer?.email}{d.customer?.phone ? ` · ${d.customer.phone}` : ""}</div>
            <div className="mt-2"><Tag color={STATUS_COLOR[d.status]}>{RECOVERY_STATUS_LABEL[d.status]}</Tag>{d.closedReason && <span className="text-xs text-text-muted">{reasonLabel(d.closedReason)}</span>}</div>
            <div className="text-xs text-text-muted mt-1">Abandoned {when(d.abandonedAt)} · estimated value {money(d.cartValue)}</div>
            {d.recoveredOrder && <div className="text-sm mt-2">Recovered by order <b>{d.recoveredOrder.orderNumber}</b> ({money(d.recoveredOrder.total)})</div>}
          </div>
          <div>
            <div className="font-medium mb-1">Items when abandoned</div>
            <ul className="list-disc pl-5 text-sm">{(d.itemsSnapshot ?? []).map((l: any, i: number) => <li key={i}>{l.name} × {l.quantity}</li>)}</ul>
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
                      {e.openedAt ? ` · link opened ${when(e.openedAt)}` : ""}{e.redeemedAt ? ` · cart restored ${when(e.redeemedAt)}` : ""}
                    </div>
                    {e.lastError && <div className="text-xs text-text-muted">{reasonLabel(e.lastError)}</div>}
                    {e.status === "FAILED" && e.outcomeUnknown && (
                      <div className="text-xs text-text-muted">This e-mail may already have been delivered, so it is not sent again and cannot be retried.</div>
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
