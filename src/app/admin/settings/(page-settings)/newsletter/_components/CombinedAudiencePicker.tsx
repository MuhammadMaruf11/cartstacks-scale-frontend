/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useMemo, useState } from "react";
import { Alert, Button, Input, Table, Tabs, Tag } from "antd";
import { useNewsletterContacts, useNewsletterPurchasers } from "@/hooks/useNewsletter";
import { useManualRecipients, useNewsletterCustomers } from "@/hooks/useNewsletterSources";
import { useNewsletterAccess } from "@/hooks/useNewsletterAccess";

// COMBINED RECIPIENT SELECTION (e-mail). Pick individual records from any of the four sources; the basket below is the
// reviewable selection (remove one at a time). The server merges the sources into ONE recipient per normalised address,
// applies consent + suppression and explains every exclusion (see the preview under the form).
export type SourceKey = "subscribers" | "manual" | "customers" | "purchasers";
type Basket = Record<SourceKey, Record<string, string>>; // source -> id -> label
const EMPTY: Basket = { subscribers: {}, manual: {}, customers: {}, purchasers: {} };
const LABEL: Record<SourceKey, string> = { subscribers: "Subscribers", manual: "Manual bulk", customers: "Customers", purchasers: "Order-confirmed" };
const PAGE = 10;

export interface CombinedPick {
  audience: any | null; // null = nothing selected
  count: number;
}

export function buildCombinedAudience(b: Basket, sku: string, storeId?: string) {
  const sources: any = {};
  if (Object.keys(b.subscribers).length) sources.subscribers = { contactIds: Object.keys(b.subscribers) };
  if (Object.keys(b.manual).length) sources.manual = { ids: Object.keys(b.manual) };
  if (Object.keys(b.customers).length) sources.customers = { ids: Object.keys(b.customers) };
  if (Object.keys(b.purchasers).length) sources.purchasers = { sku: sku || undefined, purchaserKeys: Object.keys(b.purchasers), ...(storeId ? { storeId } : {}) };
  return Object.keys(sources).length ? { type: "combined", sources } : null;
}

type PanelProps = { sel: (src: SourceKey, rows: any[], idOf: (r: any) => string, labelOf: (r: any) => string) => any };

function Subscribers({ sel }: PanelProps) {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const res = useNewsletterContacts({ page, limit: PAGE, search: q || undefined });
  const rows = res.data?.data ?? [];
  return (
    <div className="space-y-2">
      <Input.Search allowClear placeholder="Search subscribers" onSearch={(v) => { setQ(v.trim()); setPage(1); }} className="!w-72" />
      <Table size="small" rowKey="id" loading={res.isFetching} dataSource={rows}
        rowSelection={sel("subscribers", rows, (r) => r.id, (r) => r.email || r.phone || r.name || r.id)}
        columns={[
          { title: "Name", dataIndex: "name", render: (v: string) => v || "—" },
          { title: "Email", dataIndex: "email", render: (v: string) => v || "—" },
          { title: "Consent", dataIndex: "consentStatus", render: (v: string) => <Tag color={v === "OPTED_IN" ? "green" : v === "WITHDRAWN" ? "red" : "default"}>{v === "OPTED_IN" ? "Opted in" : v === "WITHDRAWN" ? "Withdrawn" : "No consent"}</Tag> },
        ]}
        pagination={{ current: page, pageSize: PAGE, total: res.data?.meta?.total ?? 0, onChange: setPage, showSizeChanger: false }} />
    </div>
  );
}

function Manual({ sel }: PanelProps) {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const res = useManualRecipients({ page, limit: PAGE, search: q || undefined });
  const rows = res.data?.data ?? [];
  return (
    <div className="space-y-2">
      <Input.Search allowClear placeholder="Search manual recipients" onSearch={(v) => { setQ(v.trim()); setPage(1); }} className="!w-72" />
      <Table size="small" rowKey="id" loading={res.isFetching} dataSource={rows}
        rowSelection={sel("manual", rows, (r) => r.id, (r) => r.email)}
        columns={[
          { title: "Email", dataIndex: "email" },
          { title: "Name", dataIndex: "name", render: (v: string) => v || "—" },
          { title: "Eligibility", render: (_: any, r: any) => r.eligible ? <Tag color="green">Eligible</Tag> : <Tag title={r.ineligibleReason}>{r.suppressed ? "Suppressed" : "Not eligible"}</Tag> },
        ]}
        pagination={{ current: page, pageSize: PAGE, total: res.data?.meta?.total ?? 0, onChange: setPage, showSizeChanger: false }} />
    </div>
  );
}

function Customers({ sel }: PanelProps) {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const res = useNewsletterCustomers({ page, limit: PAGE, search: q || undefined });
  const rows = res.data?.data ?? [];
  return (
    <div className="space-y-2">
      <Input.Search allowClear placeholder="Search customers by name, email or phone" onSearch={(v) => { setQ(v.trim()); setPage(1); }} className="!w-80" />
      <Table size="small" rowKey="id" loading={res.isFetching} dataSource={rows}
        rowSelection={sel("customers", rows, (r) => r.id, (r) => r.email || r.name || r.id)}
        columns={[
          { title: "Name", dataIndex: "name", render: (v: string) => v || "—" },
          { title: "Email", dataIndex: "email", render: (v: string) => v || "—" },
          { title: "Phone", dataIndex: "phone", render: (v: string) => v || "—" },
          { title: "Marketing", render: (_: any, r: any) => r.emailable ? <Tag color="green">Emailable</Tag> : <Tag title={r.reason}>Not emailable</Tag> },
        ]}
        pagination={{ current: page, pageSize: PAGE, total: res.data?.meta?.total ?? 0, onChange: setPage, showSizeChanger: false }} />
      <p className="text-xs text-text-secondary">Being a customer is not marketing consent: customers are only emailed when they also opted in as subscribers.</p>
    </div>
  );
}

function Purchasers({ sel, sku, setSku, skuInput, setSkuInput, storeId, storeSelect }: PanelProps & { sku: string; setSku: (v: string) => void; skuInput: string; setSkuInput: (v: string) => void; storeId?: string; storeSelect?: React.ReactNode }) {
  const [page, setPage] = useState(1);
  const res = useNewsletterPurchasers({ sku, page, limit: PAGE, channel: "EMAIL", storeId });
  const rows = res.data?.data ?? [];
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Input.Search allowClear placeholder="Product SKU" value={skuInput} onChange={(e) => setSkuInput(e.target.value)} onSearch={(v) => { setSku(v.trim()); setPage(1); }} className="!w-64" />
        {storeSelect}
      </div>
      {sku ? (
        <Table size="small" rowKey="key" loading={res.isFetching} dataSource={rows}
          rowSelection={sel("purchasers", rows, (r) => r.key, (r) => r.email || r.name || r.phone)}
          columns={[
            { title: "Name", dataIndex: "name" },
            { title: "Email", dataIndex: "email", render: (v: string) => v || "—" },
            { title: "Orders", dataIndex: "orders", width: 70 },
            { title: "Last order", render: (_: any, r: any) => `${r.lastOrderNumber} · ${new Date(r.lastOrderAt).toLocaleDateString("en-GB")}` },
            { title: "Marketing", render: (_: any, r: any) => r.suppressed ? <Tag color="red">Unsubscribed</Tag> : r.consented ? <Tag color="green">Opted in</Tag> : <Tag>No consent</Tag> },
          ]}
          pagination={{ current: page, pageSize: PAGE, total: res.data?.meta?.total ?? 0, onChange: setPage, showSizeChanger: false }} />
      ) : (
        <p className="rounded border border-dashed border-slate-300 p-4 text-center text-text-secondary">Enter a SKU to find customers who ordered it.</p>
      )}
    </div>
  );
}


export default function CombinedAudiencePicker({ onChange, storeId, storeSelect }: { onChange: (p: CombinedPick) => void; storeId?: string; storeSelect?: React.ReactNode }) {
  const access = useNewsletterAccess();
  const [basket, setBasket] = useState<Basket>(EMPTY);
  const [sku, setSku] = useState("");
  const [skuInput, setSkuInput] = useState("");

  const count = useMemo(() => Object.values(basket).reduce((n, m) => n + Object.keys(m).length, 0), [basket]);
  useEffect(() => {
    onChange({ audience: buildCombinedAudience(basket, sku, storeId), count });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basket, sku, storeId]);

  const toggle = (src: SourceKey, items: Array<{ id: string; label: string }>, on: boolean) =>
    setBasket((b) => {
      const next = { ...b[src] };
      items.forEach((i) => (on ? (next[i.id] = i.label) : delete next[i.id]));
      return { ...b, [src]: next };
    });

  const selection = (src: SourceKey, rows: any[], idOf: (r: any) => string, labelOf: (r: any) => string) => ({
    selectedRowKeys: Object.keys(basket[src]),
    preserveSelectedRowKeys: true,
    onSelect: (r: any, on: boolean) => toggle(src, [{ id: idOf(r), label: labelOf(r) }], on),
    onSelectAll: (on: boolean, _sel: any[], changed: any[]) => toggle(src, changed.map((r) => ({ id: idOf(r), label: labelOf(r) })), on),
    getCheckboxProps: () => ({}),
  });

  const basketRows = (Object.keys(basket) as SourceKey[]).flatMap((s) => Object.entries(basket[s]).map(([id, label]) => ({ key: `${s}:${id}`, s, id, label })));

  return (
    <div className="space-y-3">
      <Tabs
        size="small"
        items={[
          ...(access.canManageContacts ? [{ key: "subscribers", label: `Subscribers${Object.keys(basket.subscribers).length ? ` (${Object.keys(basket.subscribers).length})` : ""}`, children: <Subscribers sel={selection} /> }] : []),
          ...(access.canManageManual ? [{ key: "manual", label: `Manual bulk${Object.keys(basket.manual).length ? ` (${Object.keys(basket.manual).length})` : ""}`, children: <Manual sel={selection} /> }] : []),
          { key: "customers", label: `Customers${Object.keys(basket.customers).length ? ` (${Object.keys(basket.customers).length})` : ""}`, children: <Customers sel={selection} /> },
          { key: "purchasers", label: `Order-confirmed${Object.keys(basket.purchasers).length ? ` (${Object.keys(basket.purchasers).length})` : ""}`, children: <Purchasers sel={selection} sku={sku} setSku={setSku} skuInput={skuInput} setSkuInput={setSkuInput} storeId={storeId} storeSelect={storeSelect} /> },
        ]}
      />
      <div className="rounded border border-slate-200 p-3">
        <div className="mb-2 flex items-center justify-between">
          <strong>Selected recipients ({count})</strong>
          {count > 0 && <Button size="small" onClick={() => setBasket(EMPTY)}>Remove all</Button>}
        </div>
        {count === 0 ? (
          <p className="text-sm text-text-secondary">Nothing selected yet. Pick records from one or more sources above.</p>
        ) : (
          <Table size="small" rowKey="key" dataSource={basketRows} pagination={{ pageSize: 10, hideOnSinglePage: true }}
            columns={[
              { title: "Recipient", dataIndex: "label", render: (v: string) => <span className="break-all">{v}</span> },
              { title: "Source", dataIndex: "s", render: (s: SourceKey) => <Tag>{LABEL[s]}</Tag>, width: 140 },
              { title: "", width: 90, render: (_: any, r: any) => <Button size="small" type="link" onClick={() => toggle(r.s, [{ id: r.id, label: r.label }], false)}>Remove</Button> },
            ]} />
        )}
        <Alert className="!mt-2" type="info" showIcon title="The same address in several sources receives ONE email. Consent and unsubscribes are checked for every address; anyone excluded is listed with the reason in the check below." />
      </div>
    </div>
  );
}

// Shown under the form for a combined audience: per-source counts, duplicates removed and WHY recipients are excluded.
export function CombinedPreviewDetails({ data }: { data: any }) {
  const s = data?.summary;
  if (!s) return null;
  const SRC: Record<string, string> = { SUBSCRIBER: "Subscribers", MANUAL: "Manual bulk", CUSTOMER: "Customers", PURCHASER: "Order-confirmed" };
  const sample: any[] = data.excludedSample ?? [];
  return (
    <div className="space-y-2 rounded border border-slate-200 p-3 text-sm">
      <div className="flex flex-wrap gap-2">
        {Object.entries(s.bySource ?? {}).map(([k, v]: any) => (
          <Tag key={k}>{SRC[k] ?? k}: {v.selected} selected · {v.eligible} eligible · {v.excluded} excluded</Tag>
        ))}
        {s.duplicatesRemoved > 0 && <Tag color="blue">{s.duplicatesRemoved} duplicate address(es) merged</Tag>}
      </div>
      {sample.length > 0 && (
        <Table size="small" rowKey={(r: any) => `${r.email}-${r.reason}-${r.sourceType}`} dataSource={sample} pagination={{ pageSize: 5, hideOnSinglePage: true }}
          columns={[
            { title: "Excluded recipient", render: (_: any, r: any) => <span className="break-all">{r.email || r.phone || r.name || "—"}</span> },
            { title: "Source", render: (_: any, r: any) => SRC[r.sourceType] ?? r.sourceType },
            { title: "Why", dataIndex: "reason" },
          ]} />
      )}
    </div>
  );
}
