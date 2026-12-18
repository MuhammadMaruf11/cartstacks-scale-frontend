/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState } from "react";
import { Alert, Button, Collapse, Input, Radio, Select, Switch, Table, Tag } from "antd";
import { MdAdd, MdDelete } from "react-icons/md";
import {
  HIST_TABLE_LABEL, HistDefaults, HistOptionsForm, parseProductMapText, productMapToText, validateOptionsForm,
} from "@/lib/historicalOrderImport";

interface Props {
  value: HistOptionsForm;
  onChange: (v: HistOptionsForm) => void;
  defaults: HistDefaults | undefined;
  disabled?: boolean;
  /** show validation messages (after the first attempt) */
  showErrors?: boolean;
}

/** Legacy word -> CartStacks Scale status. Only the words you add here differ from the built-in defaults. */
function WordMapEditor({ value, onChange, allowed, defaults, disabled, label }: {
  value: Record<string, string>; onChange: (m: Record<string, string>) => void; allowed: string[]; defaults: Record<string, string>; disabled?: boolean; label: string;
}) {
  const entries = Object.entries(value);
  return (
    <div className="space-y-2">
      {entries.length === 0 && <div className="text-xs text-gray-500">No changes: the built-in words below are used.</div>}
      {entries.map(([word, target], i) => (
        <div key={i} className="flex flex-wrap items-center gap-2">
          <Input
            className="!w-48" size="small" placeholder="Legacy word (e.g. shipped out)" value={word} disabled={disabled} maxLength={60}
            onChange={(e) => { const next: Record<string, string> = {}; entries.forEach(([k, v], j) => { next[j === i ? e.target.value : k] = v; }); onChange(next); }}
          />
          <span className="text-gray-400">→</span>
          <Select
            size="small" className="!w-48" value={target} disabled={disabled}
            options={allowed.map((a) => ({ value: a, label: a }))}
            onChange={(v) => onChange({ ...value, [word]: v })}
          />
          <Button size="small" type="text" danger icon={<MdDelete />} disabled={disabled} aria-label="Remove" onClick={() => { const next = { ...value }; delete next[word]; onChange(next); }} />
        </div>
      ))}
      <Button size="small" icon={<MdAdd />} disabled={disabled || entries.length >= 100} onClick={() => onChange({ ...value, [`word ${entries.length + 1}`]: allowed[0] })}>Add {label} mapping</Button>
      <Collapse ghost size="small" items={[{
        key: "d", label: `Built-in ${label} words (${Object.keys(defaults).length})`,
        children: <div className="flex flex-wrap gap-1">{Object.entries(defaults).map(([k, v]) => <Tag key={k}>{k} → {v}</Tag>)}</div>,
      }]} />
    </div>
  );
}

function ProductMapField({ value, onChange, disabled }: { value: Record<string, string>; onChange: (m: Record<string, string>) => void; disabled?: boolean }) {
  const [text, setText] = useState(() => productMapToText(value));
  const bad = parseProductMapText(text).bad;
  return (
    <div className="space-y-1">
      <p className="m-0 text-xs text-gray-500">For products that were renamed or re-coded. One per line: <code>legacy product id or SKU = current SKU</code>. Items are matched to current products by SKU; anything unmatched keeps its original details.</p>
      <Input.TextArea rows={4} disabled={disabled} placeholder={"OLD-TSHIRT=TSHIRT-BLK\n1234=CAP-01"} value={text}
        onChange={(e) => { setText(e.target.value); onChange(parseProductMapText(e.target.value).map); }} />
      {bad.length > 0 && <div className="text-xs text-red-600">Line {bad.slice(0, 5).join(", ")} could not be read (use legacy=BIKUBUY). Those lines are ignored.</div>}
    </div>
  );
}

export default function OptionsForm({ value, onChange, defaults, disabled, showErrors }: Props) {
  const set = (patch: Partial<HistOptionsForm>) => onChange({ ...value, ...patch });
  const errors = showErrors ? validateOptionsForm(value) : [];

  const aliasRows = (table: string) =>
    Object.entries(defaults?.fieldAliases?.[table] ?? {}).map(([field, aliases]) => ({ field, aliases }));

  return (
    <div className="space-y-4">
      {errors.length > 0 && <Alert type="error" showIcon title={errors.map((e) => <div key={e}>{e}</div>)} />}

      <div className="grid gap-3 md:grid-cols-2">
        <label className="block text-sm">
          <span className="font-medium">Source key *</span>
          <Input value={value.sourceKey} disabled={disabled} maxLength={40} placeholder="oldshop" status={errors.some((e) => e.startsWith("Source key")) ? "error" : undefined}
            onChange={(e) => set({ sourceKey: e.target.value })} />
          <span className="text-xs text-gray-500">A short name for the old system. It keeps legacy order ids of different systems apart. Use the same key every time you import from the same system.</span>
        </label>
        <label className="block text-sm">
          <span className="font-medium">Display name</span>
          <Input value={value.sourceLabel} disabled={disabled} maxLength={60} placeholder="Old Shop (2019-2023)" onChange={(e) => set({ sourceLabel: e.target.value })} />
          <span className="text-xs text-gray-500">Optional. Shown as the order&apos;s source.</span>
        </label>
        <label className="block text-sm">
          <span className="font-medium">Order number prefix</span>
          <Input value={value.orderNumberPrefix} disabled={disabled} maxLength={12} placeholder="LEG" onChange={(e) => set({ orderNumberPrefix: e.target.value })} />
          <span className="text-xs text-gray-500">Imported orders are numbered PREFIX-legacy number. They never use CartStacks Scale&apos;s own order number sequence.</span>
        </label>
        <label className="block text-sm">
          <span className="font-medium">Time zone of the old dates</span>
          <Input value={value.utcOffset} disabled={disabled} maxLength={6} placeholder="+06:00" onChange={(e) => set({ utcOffset: e.target.value })} />
          <span className="text-xs text-gray-500">Applied only to dates without a time zone, e.g. +06:00 for Bangladesh.</span>
        </label>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="text-sm">
          <div className="font-medium mb-1">Link to existing customers</div>
          <Radio.Group value={value.linkCustomers} disabled={disabled} onChange={(e) => set({ linkCustomers: e.target.value })}
            options={[{ value: "EMAIL", label: "By exact e-mail match" }, { value: "NONE", label: "Never link" }]} />
          <div className="text-xs text-gray-500 mt-1">No customer account is ever created. An order without a match keeps the customer details it had.</div>
        </div>
        <div className="text-sm">
          <div className="font-medium mb-1">Products that no longer exist</div>
          <Radio.Group value={value.unmatchedProducts} disabled={disabled} onChange={(e) => set({ unmatchedProducts: e.target.value })}
            options={[{ value: "PLACEHOLDER", label: "Keep the order (recommended)" }, { value: "REJECT", label: "Reject the order" }]} />
          <div className="text-xs text-gray-500 mt-1">Kept orders show the original name, SKU and price. A hidden system product is used internally; it is never shown or sold.</div>
        </div>
      </div>

      <div className={`rounded border p-3 ${value.recordPayments ? "border-orange-400 bg-orange-50" : ""}`}>
        <div className="flex items-center gap-3">
          <Switch checked={value.recordPayments} disabled={disabled} onChange={(v) => set({ recordPayments: v })} aria-label="Create payment ledger records" />
          <b>Create payment ledger records from the uploaded payment data</b>
          <Tag color={value.recordPayments ? "orange" : "default"}>{value.recordPayments ? "ON" : "OFF (default)"}</Tag>
        </div>
        <p className="m-0 mt-2 text-xs text-gray-600">
          OFF: the order&apos;s payment status is stored as imported, but no payment records are created, so accounting and payment reports are not affected.
          ON: a payment record is created ONLY for payments in your file that have an amount, a status (paid / refunded / failed), a valid date and a method; they appear in
          accounting on their original dates. An order with an incomplete payment becomes an invalid row; nothing is guessed. No payment is processed and no gateway is called.
        </p>
      </div>

      <Collapse
        items={[
          {
            key: "status", label: "Status words (how legacy order and payment statuses are understood)",
            children: (
              <div className="space-y-4">
                <div>
                  <div className="font-medium text-sm mb-1">Order status</div>
                  <WordMapEditor label="status" value={value.statusMap} onChange={(m) => set({ statusMap: m })} allowed={defaults?.orderStatuses ?? []} defaults={defaults?.statusMap ?? {}} disabled={disabled || !defaults} />
                </div>
                <div>
                  <div className="font-medium text-sm mb-1">Payment status</div>
                  <WordMapEditor label="payment status" value={value.paymentStatusMap} onChange={(m) => set({ paymentStatusMap: m })} allowed={defaults?.paymentStatuses ?? []} defaults={defaults?.paymentStatusMap ?? {}} disabled={disabled || !defaults} />
                </div>
                <div className="text-xs text-gray-500">An order whose status word is neither built in nor added here becomes an invalid row; the status is never guessed.</div>
              </div>
            ),
          },
          {
            key: "columns", label: "Column names (if your export uses different names)",
            children: !defaults ? <span className="text-sm text-gray-500">Loading…</span> : (
              <div className="space-y-3">
                <p className="m-0 text-xs text-gray-500">Names are matched without regard to upper / lower case; common names are recognised automatically (listed below). Fill a box only if your file uses a different column name. Dots reach nested values, e.g. billing.name.</p>
                <Collapse size="small" items={Object.keys(defaults.fieldAliases).map((table) => ({
                  key: table, label: `${HIST_TABLE_LABEL[table] ?? table} (${Object.keys(defaults.fieldAliases[table]).length} fields)`,
                  children: (
                    <Table size="small" pagination={false} rowKey="field" dataSource={aliasRows(table)} scroll={{ x: 560 }}
                      columns={[
                        { title: "Field", dataIndex: "field", width: 150, render: (v: string) => <code>{v}</code> },
                        { title: "Recognised automatically", dataIndex: "aliases", render: (a: string[]) => <span className="text-xs text-gray-500">{a.slice(0, 8).join(", ")}{a.length > 8 ? ", …" : ""}</span> },
                        {
                          title: "Your column", width: 200,
                          render: (_: any, r: any) => (
                            <Input size="small" disabled={disabled} maxLength={78} placeholder={r.aliases[0]} value={value.fields[table]?.[r.field] ?? ""}
                              onChange={(e) => set({ fields: { ...value.fields, [table]: { ...(value.fields[table] ?? {}), [r.field]: e.target.value } } })} />
                          ),
                        },
                      ] as any} />
                  ),
                }))} />
              </div>
            ),
          },
          {
            key: "products", label: "Product code mapping (optional)",
            children: (
              <ProductMapField value={value.productMap} onChange={(m) => set({ productMap: m })} disabled={disabled} />
            ),
          },
        ]}
      />
    </div>
  );
}
