/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState } from "react";
import { Alert, Button, Checkbox, Input, Modal, Popconfirm, Select, Table, Tag, Tooltip } from "antd";
import toast from "react-hot-toast";
import {
  useDeleteNewsletterContact,
  useConfirmLegacySignups,
  useNewsletterCompliance,
  useNewsletterContacts,
  useRecordConsent,
  useSaveNewsletterContact,
  useWithdrawConsent,
  type Channel,
  type ConsentStatus,
  type ContactStatus,
} from "@/hooks/useNewsletter";
import { consentEvidence, consentNoteError, consentView, legacyConfirmError, suppressedChannelNames } from "@/lib/newsletterConsent";
import ImportContactsModal from "./ImportContactsModal";
import SubscriberCsvImportModal from "./SubscriberCsvImportModal";
import SubscriberCsvExportModal from "./SubscriberCsvExportModal";
import { useNewsletterAccess } from "@/hooks/useNewsletterAccess";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const tag = (s: ContactStatus) => <Tag color={s === "SENT" ? "green" : s === "FAILED" ? "red" : s === "PENDING" ? "gold" : "default"}>{s === "NONE" ? "—" : s === "SENT" ? "Accepted" : s}</Tag>;

export default function NewsletterContacts() {
  const access = useNewsletterAccess();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [dSearch, setDSearch] = useState("");
  const [ch, setCh] = useState<Channel | undefined>();
  const [st, setSt] = useState<ContactStatus | undefined>();
  const [cons, setCons] = useState<ConsentStatus | undefined>();
  // consent dialog: record consent, or re-subscribe a contact who opted out (needs explicit confirmation + evidence)
  const [dlg, setDlg] = useState<null | { c: any; note: string; reconsent: boolean }>(null);
  const [importing, setImporting] = useState(false);
  // PHASE 12B: server-side CSV import (preview → confirm) and export
  const [csvImporting, setCsvImporting] = useState(false);
  const [csvExporting, setCsvExporting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [edit, setEdit] = useState<null | { id?: string; name: string; email: string; extraEmails: string[]; phone: string; marketingConsent?: boolean; consentNote?: string }>(null);

  useEffect(() => {
    const t = setTimeout(() => { setDSearch(search.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const { data, isFetching, isError, refetch } = useNewsletterContacts({ page, limit: 20, search: dSearch || undefined, statusChannel: st ? ch ?? "EMAIL" : undefined, status: st, consent: cons });
  const save = useSaveNewsletterContact();
  const recordConsent = useRecordConsent();
  const { data: compliance } = useNewsletterCompliance();
  const confirmLegacy = useConfirmLegacySignups();
  const [legacyDlg, setLegacyDlg] = useState<null | { ok: boolean; note: string }>(null);
  const legacyCount = compliance?.legacyUnconfirmed ?? 0;
  const withdraw = useWithdrawConsent();
  const del = useDeleteNewsletterContact();

  const submit = () => {
    if (!edit || save.isPending) return;
    const extras = edit.extraEmails.map((e) => e.trim()).filter(Boolean);
    const bad = [edit.email.trim(), ...extras].filter((e) => e && !EMAIL_RE.test(e));
    if (bad.length) return toast.error(`Not a valid email: ${bad[0]}`);
    if (!edit.email.trim() && !edit.phone.trim()) return toast.error("Enter an email or a phone number");
    // Consent is only ever stated when CREATING a contact, and only with a note saying how it was given.
    const withConsent = !edit.id && !!edit.marketingConsent;
    if (withConsent) {
      const err = consentNoteError(edit.consentNote ?? "", false);
      if (err) return toast.error(err);
    }
    save.mutate(
      {
        id: edit.id, name: edit.name.trim() || undefined, email: edit.email.trim() || undefined, extraEmails: extras, phone: edit.phone.trim() || undefined,
        ...(withConsent ? { marketingConsent: true, consentNote: (edit.consentNote ?? "").trim() } : {}),
      },
      { onSuccess: () => setEdit(null) },
    );
  };

  const needsReconsent = (c: any) => c.consentStatus === "WITHDRAWN" || suppressedChannelNames(c.suppressed).length > 0;
  const submitConsent = () => {
    if (!dlg || recordConsent.isPending) return;
    const rc = needsReconsent(dlg.c);
    if (rc && !dlg.reconsent) return toast.error("Tick the confirmation to re-subscribe this contact");
    const err = consentNoteError(dlg.note, rc);
    if (err) return toast.error(err);
    recordConsent.mutate({ id: dlg.c.id, note: dlg.note.trim(), reconsent: rc }, { onSuccess: () => setDlg(null) });
  };

  const columns: any[] = [
    { title: "Name", dataIndex: "name", render: (v: string) => v || "—" },
    { title: "Emails", render: (_: any, r: any) => <div className="space-y-0.5">{[r.email, ...(r.extraEmails ?? [])].filter(Boolean).map((e: string) => <div key={e} className="break-all text-sm">{e}</div>)}{!r.email && !r.extraEmails?.length && "—"}</div> },
    { title: "Phone", dataIndex: "phone", render: (v: string) => v || "—" },
    {
      title: "Marketing consent",
      width: 190,
      render: (_: any, r: any) => {
        const v = consentView(r.consentStatus, r.suppressed, r.consentSource);
        return (
          <Tooltip title={<div><div>{v.hint}</div><div className="mt-1 opacity-80">{consentEvidence(r)}</div></div>}>
            <Tag color={v.color} className="!whitespace-normal">{v.label}</Tag>
          </Tooltip>
        );
      },
    },
    { title: "Email", render: (_: any, r: any) => <span title={r.emailError ?? ""}>{tag(r.emailStatus)}</span> },
    { title: "WhatsApp", render: (_: any, r: any) => <span title={r.whatsappError ?? ""}>{tag(r.whatsappStatus)}</span> },
    { title: "SMS", render: (_: any, r: any) => <span title={r.smsError ?? ""}>{tag(r.smsStatus)}</span> },
    {
      title: "Action",
      width: 280,
      render: (_: any, r: any) => (
        <div className="flex flex-wrap gap-2">
          {access.canManageConsent && <Button size="small" onClick={() => setDlg({ c: r, note: "", reconsent: false })}>{r.consentStatus === "OPTED_IN" && !needsReconsent(r) ? "Consent" : "Record consent"}</Button>}
          {access.canManageConsent && r.consentStatus !== "WITHDRAWN" && (
            <Popconfirm title="Opt this contact out of all marketing messages?" description="They will not receive any marketing email, WhatsApp or SMS." okText="Opt out" okButtonProps={{ danger: true }} onConfirm={() => withdraw.mutate({ id: r.id })}>
              <Button size="small">Opt out</Button>
            </Popconfirm>
          )}
          <Button size="small" onClick={() => setEdit({ id: r.id, name: r.name ?? "", email: r.email ?? "", extraEmails: r.extraEmails ?? [], phone: r.phone ?? "" })}>Edit</Button>
          <Popconfirm title="Delete this contact?" okText="Delete" okButtonProps={{ danger: true }} onConfirm={() => del.mutate(r.id)}>
            <Button size="small" danger>Delete</Button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <div className="admin-card space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Input allowClear placeholder="Search name, email, phone…" value={search} onChange={(e) => setSearch(e.target.value)} className="!w-64" />
        <Select allowClear placeholder="Channel" value={ch} onChange={(v) => { setCh(v); setPage(1); }} className="!w-32" options={[{ value: "EMAIL", label: "Email" }, { value: "WHATSAPP", label: "WhatsApp" }, { value: "SMS", label: "SMS" }]} />
        <Select allowClear placeholder="Status" value={st} onChange={(v) => { setSt(v); setPage(1); }} className="!w-36" options={[{ value: "NONE", label: "Never sent" }, { value: "PENDING", label: "Pending" }, { value: "SENT", label: "Accepted" }, { value: "FAILED", label: "Failed" }]} />
        <Select allowClear placeholder="Consent" value={cons} onChange={(v) => { setCons(v); setPage(1); }} className="!w-40" options={[{ value: "OPTED_IN", label: "Opted in" }, { value: "NONE", label: "No consent" }, { value: "WITHDRAWN", label: "Withdrawn" }]} />
        <span className="ml-auto flex gap-2">
          {access.canExportContactsCsv && <Button onClick={() => setCsvExporting(true)}>Export CSV{selectedIds.length ? ` (${selectedIds.length} selected)` : ""}</Button>}
          {access.canImportContactsCsv && <Button onClick={() => setCsvImporting(true)}>Import CSV (with preview)</Button>}
          <Button onClick={() => setImporting(true)}>Quick import (CSV / XLSX)</Button>
          <Button type="primary" onClick={() => setEdit({ name: "", email: "", extraEmails: [], phone: "" })}>Add contact</Button>
        </span>
      </div>
      {legacyCount > 0 && (
      <Alert type="info" showIcon
        title={`${legacyCount.toLocaleString("en-US")} legacy sign-up${legacyCount === 1 ? "" : "s"} from the storefront form have no recorded consent`}
        description="They are not sent marketing messages. You can leave them as they are, or confirm them (one recorded decision) if you are satisfied the old form made the purpose clear."
        action={<Button size="small" onClick={() => setLegacyDlg({ ok: false, note: "" })}>Review &amp; confirm…</Button>} />
      )}
      {isError ? (
        <p className="text-sm text-red-600">Could not load contacts. <button className="underline" onClick={() => refetch()}>Try again</button></p>
      ) : (
      <Table size="small" rowKey="id" columns={columns} dataSource={data?.data ?? []} loading={isFetching} scroll={{ x: "max-content" }}
          rowSelection={access.canExportContactsCsv ? { selectedRowKeys: selectedIds, onChange: (k) => setSelectedIds(k as string[]) } : undefined}
          pagination={{ current: page, pageSize: 20, total: data?.meta?.total ?? 0, showSizeChanger: false, onChange: setPage, hideOnSinglePage: true }}
          locale={{ emptyText: "No contacts yet. Add one, import a file, or wait for storefront sign-ups." }} />
      )}
      <p className="text-xs text-text-secondary">&ldquo;Accepted&rdquo; means the provider took the message; it is not proof of delivery. Only contacts who are <b>Opted in</b> receive marketing campaigns; orders, imports and admin-added contacts are not consent.</p>

      <Modal open={!!edit} title={edit?.id ? "Edit contact" : "Add contact"} okText="Save" confirmLoading={save.isPending} onOk={submit} onCancel={() => !save.isPending && setEdit(null)} destroyOnHidden>
        {edit && (
          <div className="space-y-3">
            <Input placeholder="Name" maxLength={120} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            <Input placeholder="Primary email" maxLength={254} value={edit.email} onChange={(e) => setEdit({ ...edit, email: e.target.value })} />
            <div className="space-y-2">
              <p className="text-sm font-medium">Additional email addresses</p>
              {edit.extraEmails.map((x, i) => (
                <div key={i} className="flex gap-2">
                  <Input value={x} maxLength={254} onChange={(e) => setEdit({ ...edit, extraEmails: edit.extraEmails.map((v, n) => (n === i ? e.target.value : v)) })} />
                  <Button onClick={() => setEdit({ ...edit, extraEmails: edit.extraEmails.filter((_, n) => n !== i) })}>Remove</Button>
                </div>
              ))}
              {edit.extraEmails.length < 10 && <Button size="small" onClick={() => setEdit({ ...edit, extraEmails: [...edit.extraEmails, ""] })}>+ Add email</Button>}
            </div>
            <Input placeholder="Phone (e.g. 01712345678)" maxLength={30} value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} />
            {edit.id ? (
              <p className="text-xs text-text-secondary">Editing never grants consent. If you <b>add or change</b> an email address or phone number, the existing marketing consent is <b>not transferred</b> to it: the contact goes back to &quot;No consent&quot; until you use <b>Record consent</b> with evidence. Opt-outs are never removed by an edit.</p>
            ) : (
              <div className="rounded-lg border border-border p-3 space-y-2">
                <Checkbox checked={!!edit.marketingConsent} onChange={(e) => setEdit({ ...edit, marketingConsent: e.target.checked })}>
                  <span className="text-sm font-medium">This person agreed to receive marketing messages</span>
                </Checkbox>
                {edit.marketingConsent ? (
                  <Input.TextArea rows={2} maxLength={300} showCount value={edit.consentNote ?? ""} aria-label="How consent was given" placeholder="How did they agree? e.g. signed form at the shop, 2 Oct 2026" onChange={(e) => setEdit({ ...edit, consentNote: e.target.value })} />
                ) : (
                  <p className="text-xs text-text-secondary">Not ticked: the contact is saved but receives no marketing messages.</p>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
      <Modal
        open={!!dlg}
        title={dlg ? (needsReconsent(dlg.c) ? "Re-subscribe this contact?" : "Marketing consent") : ""}
        okText={dlg && needsReconsent(dlg.c) ? "Record re-consent" : "Record consent"}
        okButtonProps={{ style: dlg?.c.consentStatus === "OPTED_IN" && !needsReconsent(dlg.c) ? { display: "none" } : undefined }}
        cancelText="Close"
        confirmLoading={recordConsent.isPending}
        onOk={submitConsent}
        onCancel={() => !recordConsent.isPending && setDlg(null)}
        destroyOnHidden
      >
        {dlg && (() => {
          const v = consentView(dlg.c.consentStatus, dlg.c.suppressed, dlg.c.consentSource);
          const rc = needsReconsent(dlg.c);
          return (
            <div className="space-y-3">
              <p className="break-all text-sm"><b>{dlg.c.name || dlg.c.email || dlg.c.phone}</b></p>
              <p className="text-sm"><Tag color={v.color}>{v.label}</Tag> <span className="text-text-secondary">{consentEvidence(dlg.c)}</span></p>
              {dlg.c.consentStatus === "OPTED_IN" && !rc ? (
                <p className="text-sm text-text-secondary">Consent is already on record for this contact.</p>
              ) : (
                <>
                  {rc && (
                    <Alert type="warning" showIcon title="This contact opted out"
                      description="Re-subscribe them only if they clearly asked to receive marketing messages again. Your confirmation and note are saved as evidence." />
                  )}
                  {rc && (
                    <Checkbox checked={dlg.reconsent} onChange={(e) => setDlg({ ...dlg, reconsent: e.target.checked })}>
                      <span className="text-sm">I confirm this person asked to receive marketing messages again</span>
                    </Checkbox>
                  )}
                  <Input.TextArea rows={3} maxLength={300} showCount value={dlg.note} aria-label="How consent was obtained"
                    placeholder={rc ? "What did they say, when, and how? e.g. Called on 8 Nov 2026 asking to be added again (ticket #4411)" : "How did they give consent? e.g. signed form at the shop, ticked box at checkout"}
                    onChange={(e) => setDlg({ ...dlg, note: e.target.value })} />
                </>
              )}
            </div>
          );
        })()}
      </Modal>
      <Modal
        open={!!legacyDlg}
        title="Confirm legacy sign-ups as marketing consent?"
        okText={`Opt in ${legacyCount} contact${legacyCount === 1 ? "" : "s"}`}
        okButtonProps={{ danger: true }}
        confirmLoading={confirmLegacy.isPending}
        onOk={() => {
          if (!legacyDlg || confirmLegacy.isPending) return;
          const err = legacyConfirmError(legacyDlg.ok, legacyDlg.note);
          if (err) return toast.error(err);
          confirmLegacy.mutate(legacyDlg.note.trim(), { onSuccess: () => setLegacyDlg(null) });
        }}
        onCancel={() => !confirmLegacy.isPending && setLegacyDlg(null)}
        destroyOnHidden
      >
        {legacyDlg && (
          <div className="space-y-3">
            <Alert type="warning" showIcon title="This is your decision, and it is recorded"
              description="These people typed their address into the storefront subscribe form before the site recorded any consent wording. The system does not assume that was consent. If you opt them in, your note is saved as the evidence, with your name and the time. People who already unsubscribed are never opted in." />
            <Checkbox checked={legacyDlg.ok} onChange={(e) => setLegacyDlg({ ...legacyDlg, ok: e.target.checked })}>
              <span className="text-sm">I confirm the old subscribe form made clear these people would receive marketing emails</span>
            </Checkbox>
            <Input.TextArea rows={3} maxLength={300} showCount value={legacyDlg.note} aria-label="Why these sign-ups count as consent"
              placeholder="e.g. The footer form said “Subscribe to receive our offers” next to the button; sign-ups were only made by the customers themselves."
              onChange={(e) => setLegacyDlg({ ...legacyDlg, note: e.target.value })} />
          </div>
        )}
      </Modal>
      <ImportContactsModal open={importing} onClose={() => setImporting(false)} canManageConsent={access.canManageConsent} />
      <SubscriberCsvImportModal open={csvImporting} onClose={() => setCsvImporting(false)} />
      <SubscriberCsvExportModal open={csvExporting} onClose={() => setCsvExporting(false)} selectedIds={selectedIds}
        filters={{ search: dSearch || undefined, consent: cons, status: st, statusChannel: st ? ch ?? "EMAIL" : undefined }} filteredTotal={data?.meta?.total} />
    </div>
  );
}
