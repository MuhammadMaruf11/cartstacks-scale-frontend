/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Button,
  Checkbox,
  Input,
  Modal,
  Radio,
  Segmented,
  Select,
  Table,
  Tabs,
  Tag,
} from "antd";
import toast from "react-hot-toast";
import RichTextEditor, {
  type RichTextEditorHandle,
} from "@/app/admin/_components/common/RichTextEditor";
import {
  bodyForSend,
  emptyDrafts,
  htmlToText,
  isBlank,
  setDraft,
} from "./campaignDrafts";
import {
  previewNewsletterContent,
  useCreateNewsletterCampaign,
  useAudiencePreview,
  useNewsletterCompliance,
  useNewsletterContacts,
  useNewsletterProviderStatus,
  useTestNewsletterProvider,
  useNewsletterPurchasers,
  type Channel,
  type ContactStatus,
} from "@/hooks/useNewsletter";
import { audienceSummary, consentView } from "@/lib/newsletterConsent";
import { useNewsletterAccess } from "@/hooks/useNewsletterAccess";
import CombinedAudiencePicker, { CombinedPreviewDetails, type CombinedPick } from "./CombinedAudiencePicker";
import { useStores } from "@/hooks/useStores";

const PAGE = 10;
const CHANNEL_LABEL: Record<Channel, string> = {
  EMAIL: "Email",
  WHATSAPP: "WhatsApp",
  SMS: "SMS",
};
const newKey = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `k-${Date.now()}-${Math.random().toString(36).slice(2)}`;

// Picks recipients (saved contacts, or customers who bought a product SKU), the channel and the
// message. Selections persist across pages and filters. A fresh idempotency key is generated per
// send action, so a double click / retry can never create (or send) the campaign twice.
export default function NewsletterCampaignForm() {
  const router = useRouter();
  const access = useNewsletterAccess();
  const { data: providers, refetch: refetchProviders } = useNewsletterProviderStatus(access.canManageProviders);
  // Marketing email is only allowed when a working unsubscribe link can be generated.
  const { data: compliance } = useNewsletterCompliance();
  const testProvider = useTestNewsletterProvider();
  const create = useCreateNewsletterCampaign();

  const [channel, setChannel] = useState<Channel>("EMAIL");
  const [subject, setSubject] = useState("");
  // One draft per channel: switching channels never changes another channel's content.
  const [drafts, setDrafts] = useState(emptyDrafts);
  const editorRef = useRef<RichTextEditorHandle>(null);
  const body = drafts[channel];
  const setBody = (v: string) => setDrafts((d) => setDraft(d, channel, v));
  // What will be sent, as produced by the server's sanitiser (preview tab).
  const [preview, setPreview] = useState<{
    html: string | null;
    text: string;
    blank: boolean;
  } | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const loadPreview = async () => {
    setPreviewing(true);
    try {
      const latest = bodyForSend(
        channel,
        drafts,
        channel === "EMAIL" ? editorRef.current?.getValue() : null,
      );
      setPreview(await previewNewsletterContent(channel, latest));
    } catch {
      setPreview(null);
      toast.error("Could not load the preview");
    } finally {
      setPreviewing(false);
    }
  };
  const [emailMode, setEmailMode] = useState<"primary" | "all">("primary");
  const [tab, setTab] = useState<"contacts" | "purchasers" | "combined">("contacts");
  const [combined, setCombined] = useState<CombinedPick>({ audience: null, count: 0 });

  // contacts audience
  const [cPage, setCPage] = useState(1);
  const [search, setSearch] = useState("");
  const [dSearch, setDSearch] = useState("");
  const [statusCh, setStatusCh] = useState<Channel | undefined>();
  const [status, setStatus] = useState<ContactStatus | undefined>();
  const [contactIds, setContactIds] = useState<Set<string>>(new Set());
  const [allContacts, setAllContacts] = useState(false);

  // purchasers audience
  const [skuInput, setSkuInput] = useState("");
  const [sku, setSku] = useState("");
  // optional: only customers who ordered from ONE shop (empty = all shops)
  const [storeId, setStoreId] = useState<string | undefined>();
  const storesRes: any = useStores({ limit: 100, isActive: true, sortBy: "name" }).data;
  const storeList: any[] = (() => {
    const d = storesRes?.data ?? storesRes;
    return Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : Array.isArray(d?.items) ? d.items : [];
  })();
  const [pPage, setPPage] = useState(1);
  const [keys, setKeys] = useState<Set<string>>(new Set());
  const [allPurchasers, setAllPurchasers] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDSearch(search.trim());
      setCPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const contacts = useNewsletterContacts({
    page: cPage,
    limit: PAGE,
    search: dSearch || undefined,
    statusChannel: status ? (statusCh ?? channel) : undefined,
    status,
  });
  const purchasers = useNewsletterPurchasers({ sku, page: pPage, limit: PAGE, channel, storeId });

  // The key belongs to one send action; it only changes after a success (or when the admin edits what will be sent).
  const keyRef = useRef(newKey());
  useEffect(() => {
    keyRef.current = newKey();
  }, [
    channel,
    subject,
    drafts,
    emailMode,
    tab,
    contactIds,
    keys,
    allContacts,
    allPurchasers,
    sku,
    dSearch,
    status,
    statusCh,
  ]);

  // Only the SELECTED channel's state decides whether Send is allowed; the other channels are unaffected.
  const providerState = providers?.[channel];
  const providerOk = providerState ? providerState.state === "CONFIGURED" : true;
  const count =
    tab === "combined"
      ? combined.count
      : tab === "contacts"
      ? allContacts
        ? (contacts.data?.meta?.total ?? 0)
        : contactIds.size
      : allPurchasers
        ? (purchasers.data?.meta?.total ?? 0)
        : keys.size;

  const toggleSet = (
    set: Set<string>,
    setter: (s: Set<string>) => void,
    ids: string[],
    on: boolean,
  ) => {
    const next = new Set(set);
    ids.forEach((i) => (on ? next.add(i) : next.delete(i)));
    setter(next);
  };

  // ONE definition of the audience, used by the dry-run preview AND the real send, so what is previewed is what is sent.
  const audience: any = useMemo(
    () =>
      tab === "combined"
        ? combined.audience
        : tab === "contacts"
        ? allContacts
          ? {
              type: "contacts",
              allMatching: true,
              search: dSearch || undefined,
              statusChannel: status ? (statusCh ?? channel) : undefined,
              status,
            }
          : { type: "contacts", contactIds: [...contactIds] }
        : allPurchasers
          ? { type: "purchasers", sku, allMatching: true, ...(storeId ? { storeId } : {}) }
          : { type: "purchasers", sku, purchaserKeys: [...keys], ...(storeId ? { storeId } : {}) },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tab, combined, allContacts, dSearch, status, statusCh, channel, contactIds, allPurchasers, sku, keys, storeId],
  );
  const hasSelection =
    tab === "combined"
      ? combined.count > 0
      : tab === "contacts"
      ? allContacts || contactIds.size > 0
      : sku.trim().length > 0 && (allPurchasers || keys.size > 0);
  const previewPayload = useMemo(
    () =>
      hasSelection
        ? { channel, emailMode: channel === "EMAIL" ? emailMode : undefined, audience }
        : null,
    [hasSelection, channel, emailMode, audience],
  );
  const [debouncedPreview, setDebouncedPreview] = useState<typeof previewPayload>(null);
  useEffect(() => {
    const t = setTimeout(() => setDebouncedPreview(previewPayload), 400);
    return () => clearTimeout(t);
  }, [previewPayload]);
  const audiencePreview = useAudiencePreview(debouncedPreview);
  const previewReady = !!audiencePreview.data && !audiencePreview.isPlaceholderData;
  const eligible = previewReady ? audiencePreview.data!.eligible : null;
  const complianceBlocked = channel === "EMAIL" && !!compliance && !compliance.unsubscribeReady;

  const send = () => {
    const latestBody = bodyForSend(
      channel,
      drafts,
      channel === "EMAIL" ? editorRef.current?.getValue() : null,
    );
    const payload = {
      channel,
      subject: subject.trim() || undefined,
      body: latestBody,
      emailMode: channel === "EMAIL" ? emailMode : undefined,
      audience,
    };
    const go = (confirmDuplicate: boolean) =>
      create.mutate(
        {
          ...payload,
          idempotencyKey: confirmDuplicate ? newKey() : keyRef.current,
          ...(confirmDuplicate ? { confirmDuplicate: true } : {}),
        } as any,
        {
          onSuccess: (c: any) =>
            router.push(`/admin/settings/newsletter/${(c?.data ?? c).id}`),
          onError: (e: any) => {
            if (e?.response?.data?.code === "DUPLICATE_RECENT_CAMPAIGN") {
              Modal.confirm({
                title: "Send the same message again?",
                content: e.response.data.message,
                okText: "Send again",
                okButtonProps: { danger: true },
                cancelText: "Cancel",
                onOk: () => go(true),
              });
            }
          },
        },
      );
    go(false);
  };

  const confirmSend = () => {
    if (channel === "EMAIL" && !subject.trim())
      return toast.error("Enter a subject");
    if (
      isBlank(
        channel,
        bodyForSend(
          channel,
          drafts,
          channel === "EMAIL" ? editorRef.current?.getValue() : null,
        ),
      )
    )
      return toast.error("Write the message");
    if (count === 0) return toast.error("Select at least one recipient");
    if (complianceBlocked)
      return toast.error("Marketing email can't be sent until unsubscribe is configured");
    if (eligible === 0)
      return toast.error("Nobody in this selection has marketing consent");
    const n = eligible ?? count;
    Modal.confirm({
      title: `Send ${CHANNEL_LABEL[channel]} to ${n} recipient${n === 1 ? "" : "s"}?`,
      content:
        "Only contacts with marketing consent who have not unsubscribed are sent to (checked again at the moment of sending). Recipients without a valid " +
        (channel === "EMAIL" ? "email address" : "phone number") +
        " are skipped and listed in the campaign history.",
      okText: "Send now",
      onOk: send,
    });
  };

  const contactCols: any[] = [
    { title: "Name", dataIndex: "name", render: (v: string) => v || "—" },
    {
      title: "Email",
      render: (_: any, r: any) =>
        r.email ? (
          <span>
            {r.email}
            {r.extraEmails?.length ? (
              <Tag className="!ml-1">+{r.extraEmails.length}</Tag>
            ) : null}
          </span>
        ) : (
          "—"
        ),
    },
    { title: "Phone", dataIndex: "phone", render: (v: string) => v || "—" },
    {
      title: "Consent",
      render: (_: any, r: any) => {
        const v = consentView(r.consentStatus, r.suppressed);
        return <Tag color={v.color}>{v.label}</Tag>;
      },
    },
    {
      title: `${CHANNEL_LABEL[channel]} status`,
      render: (_: any, r: any) => {
        const s: ContactStatus =
          channel === "EMAIL"
            ? r.emailStatus
            : channel === "WHATSAPP"
              ? r.whatsappStatus
              : r.smsStatus;
        return (
          <Tag
            color={
              s === "SENT"
                ? "green"
                : s === "FAILED"
                  ? "red"
                  : s === "PENDING"
                    ? "gold"
                    : "default"
            }
          >
            {s === "NONE" ? "Never sent" : s === "SENT" ? "Accepted" : s}
          </Tag>
        );
      },
    },
  ];
  const purchaserCols: any[] = [
    { title: "Name", dataIndex: "name" },
    { title: "Email", dataIndex: "email", render: (v: string) => v || "—" },
    { title: "Phone", dataIndex: "phone" },
    {
      title: "Marketing consent",
      render: (_: any, r: any) =>
        r.suppressed ? (
          <Tag color="red">Unsubscribed · skipped</Tag>
        ) : r.consented ? (
          <Tag color="green">Opted in</Tag>
        ) : (
          <Tag>No consent · skipped</Tag>
        ),
    },
    { title: "Orders", dataIndex: "orders", width: 70 },
    {
      title: "Last order",
      render: (_: any, r: any) =>
        `${r.lastOrderNumber} · ${new Date(r.lastOrderAt).toLocaleDateString("en-GB")}`,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="admin-card space-y-3">
        <h2 className="admin-section-title">1. Channel</h2>
        <Segmented
          value={channel}
          onChange={(v) => {
            setChannel(v as Channel);
            // Manual bulk and Customers are e-mail sources
            if (v !== "EMAIL" && tab === "combined") setTab("contacts");
          }}
          options={(["EMAIL", "WHATSAPP", "SMS"] as Channel[]).map((c) => ({
            value: c,
            label:
              providers && providers[c].state !== "CONFIGURED"
                ? `${CHANNEL_LABEL[c]} (${providers[c].state === "INVALID" ? "invalid" : "not set up"})`
                : CHANNEL_LABEL[c],
          }))}
        />
        <br />
        {providerState && providerState.state !== "CONFIGURED" && (
          <Alert
            type={providerState.state === "INVALID" ? "error" : "warning"}
            showIcon
            title={
              providerState.state === "INVALID"
                ? `${CHANNEL_LABEL[channel]} configuration is invalid`
                : `${CHANNEL_LABEL[channel]} is not configured on the server`
            }
            description={
              <div className="space-y-1 text-sm">
                {providerState.missing.length > 0 && (
                  <div>
                    Missing server settings: <code>{providerState.missing.join(", ")}</code>
                  </div>
                )}
                {providerState.problems.map((p) => (
                  <div key={p}>{p}</div>
                ))}
                {providerState.warnings.map((w) => (
                  <div key={w} className="text-text-secondary">
                    {w}
                  </div>
                ))}
                <div className="text-text-secondary">
                  Set these in the server environment, then restart the backend. Only {CHANNEL_LABEL[channel]} is blocked;
                  other channels keep working. Nothing is pretended as sent.
                </div>
                <Button size="small" onClick={() => void refetchProviders()}>
                  Re-check
                </Button>
              </div>
            }
          />
        )}
        {providerState?.state === "CONFIGURED" && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Tag color="green">{CHANNEL_LABEL[channel]} configured</Tag>
            {access.canManageProviders && <Button
              size="small"
              loading={testProvider.isPending}
              onClick={() =>
                testProvider.mutate(channel, {
                  onError: () => toast.error("The connection test could not be run"),
                })
              }
            >
              Test connection (sends nothing)
            </Button>}
            {testProvider.data && testProvider.data.channel === channel && (
              <Tag color={testProvider.data.state === "CONNECTED" ? "green" : testProvider.data.state === "UNTESTABLE" ? "default" : "red"}>
                {testProvider.data.message}
              </Tag>
            )}
          </div>
        )}
        {providerState && <br />}
        {channel === "EMAIL" && (
          <Radio.Group
            value={emailMode}
            onChange={(e) => setEmailMode(e.target.value)}
          >
            <Radio value="primary">Each contact&apos;s main email only</Radio>
            <Radio value="all">All of a contact&apos;s email addresses</Radio>
          </Radio.Group>
        )}
      </div>

      <div className="admin-card space-y-3">
        <h2 className="admin-section-title">
          2. Recipients{" "}
          <span className="text-sm font-normal text-text-secondary">
            ({count} selected)
          </span>
        </h2>
        <Tabs
          activeKey={tab}
          onChange={(k) => setTab(k as any)}
          items={[
            ...(channel === "EMAIL"
              ? [
                  {
                    key: "combined",
                    label: "Combined selection",
                    children: <CombinedAudiencePicker onChange={setCombined} storeId={storeId} />,
                  },
                ]
              : []),
            {
              key: "contacts",
              label: "Contacts",
              children: (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      allowClear
                      placeholder="Search name, email, phone…"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="!w-60"
                    />
                    <Select
                      allowClear
                      placeholder="Status channel"
                      value={statusCh}
                      onChange={(v) => {
                        setStatusCh(v);
                        setCPage(1);
                      }}
                      className="!w-36"
                      options={(["EMAIL", "WHATSAPP", "SMS"] as Channel[]).map(
                        (c) => ({ value: c, label: CHANNEL_LABEL[c] }),
                      )}
                    />
                    <Select
                      allowClear
                      placeholder="Status"
                      value={status}
                      onChange={(v) => {
                        setStatus(v);
                        setCPage(1);
                      }}
                      className="!w-36"
                      options={[
                        { value: "NONE", label: "Never sent" },
                        { value: "PENDING", label: "Pending" },
                        { value: "SENT", label: "Accepted" },
                        { value: "FAILED", label: "Failed" },
                      ]}
                    />
                    <Checkbox
                      checked={allContacts}
                      onChange={(e) => setAllContacts(e.target.checked)}
                    >
                      Select all {contacts.data?.meta?.total ?? 0} matching
                    </Checkbox>
                  </div>
                  <Table
                    size="small"
                    rowKey="id"
                    columns={contactCols}
                    dataSource={contacts.data?.data ?? []}
                    loading={contacts.isFetching}
                    scroll={{ x: "max-content" }}
                    rowSelection={{
                      selectedRowKeys: allContacts
                        ? (contacts.data?.data ?? []).map((r: any) => r.id)
                        : (contacts.data?.data ?? [])
                            .filter((r: any) => contactIds.has(r.id))
                            .map((r: any) => r.id),
                      getCheckboxProps: () => ({ disabled: allContacts }),
                      onSelect: (r: any, on) =>
                        toggleSet(contactIds, setContactIds, [r.id], on),
                      onSelectAll: (on, _rows, changed: any[]) =>
                        toggleSet(
                          contactIds,
                          setContactIds,
                          changed.map((c) => c.id),
                          on,
                        ),
                    }}
                    pagination={{
                      current: cPage,
                      pageSize: PAGE,
                      total: contacts.data?.meta?.total ?? 0,
                      showSizeChanger: false,
                      onChange: setCPage,
                      hideOnSinglePage: true,
                    }}
                    locale={{
                      emptyText:
                        "No contacts. Add or import contacts in the Contacts tab.",
                    }}
                  />
                </div>
              ),
            },
            {
              key: "purchasers",
              label: "Customers by product SKU",
              children: (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Input.Search
                      allowClear
                      enterButton="Find customers"
                      placeholder="Product SKU (exact)"
                      value={skuInput}
                      onChange={(e) => setSkuInput(e.target.value)}
                      onSearch={(v) => {
                        setSku(v.trim());
                        setPPage(1);
                        setKeys(new Set());
                        setAllPurchasers(false);
                      }}
                      className="!w-80"
                    />
                    <Select
                      allowClear
                      showSearch
                      optionFilterProp="label"
                      placeholder="All shops"
                      aria-label="Only customers of this shop"
                      value={storeId}
                      onChange={(v) => { setStoreId(v); setPPage(1); setKeys(new Set()); setAllPurchasers(false); }}
                      options={storeList.map((st: any) => ({ value: st.id, label: st.name }))}
                      className="!w-56"
                    />
                    {sku && (
                      <Checkbox
                        checked={allPurchasers}
                        onChange={(e) => setAllPurchasers(e.target.checked)}
                      >
                        Select all {purchasers.data?.meta?.total ?? 0} customers
                      </Checkbox>
                    )}
                  </div>
                  <p className="text-xs text-text-secondary">
                    Customers with a confirmed, non-cancelled, non-returned
                    order containing this SKU (product or variation). Guests are
                    included, grouped by phone.
                  </p>
                  {sku ? (
                    <Table
                      size="small"
                      rowKey="key"
                      columns={purchaserCols}
                      dataSource={purchasers.data?.data ?? []}
                      loading={purchasers.isFetching}
                      scroll={{ x: "max-content" }}
                      rowSelection={{
                        selectedRowKeys: allPurchasers
                          ? (purchasers.data?.data ?? []).map((r: any) => r.key)
                          : (purchasers.data?.data ?? [])
                              .filter((r: any) => keys.has(r.key))
                              .map((r: any) => r.key),
                        getCheckboxProps: () => ({ disabled: allPurchasers }),
                        onSelect: (r: any, on) =>
                          toggleSet(keys, setKeys, [r.key], on),
                        onSelectAll: (on, _rows, changed: any[]) =>
                          toggleSet(
                            keys,
                            setKeys,
                            changed.map((c) => c.key),
                            on,
                          ),
                      }}
                      pagination={{
                        current: pPage,
                        pageSize: PAGE,
                        total: purchasers.data?.meta?.total ?? 0,
                        showSizeChanger: false,
                        onChange: setPPage,
                        hideOnSinglePage: true,
                      }}
                      locale={{ emptyText: "No customer has bought this SKU." }}
                    />
                  ) : (
                    <p className="rounded border border-dashed border-slate-300 p-6 text-center text-text-secondary">
                      Enter a SKU to find customers who purchased it.
                    </p>
                  )}
                </div>
              ),
            },
          ]}
        />
      </div>

      <div className="admin-card space-y-3">
        <h2 className="admin-section-title">3. Message</h2>
        {channel === "EMAIL" && (
          <Input
            placeholder="Subject"
            maxLength={200}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          />
        )}
        {channel === "EMAIL" ? (
          <Tabs
            size="small"
            onChange={(k) => {
              if (k === "preview") void loadPreview();
            }}
            items={[
              {
                key: "edit",
                label: "Compose",
                children: (
                  <RichTextEditor
                    ref={editorRef}
                    key="email-editor"
                    value={drafts.EMAIL}
                    onChange={(v) => setDrafts((d) => setDraft(d, "EMAIL", v))}
                    liveChange
                    placeholder="Write the email: headings, bold, lists, links, images…"
                    height={360}
                  />
                ),
              },
              {
                key: "preview",
                label: "Preview (as sent)",
                children: (
                  <div className="space-y-2">
                    {previewing && (
                      <p className="text-xs text-text-secondary">
                        Loading preview…
                      </p>
                    )}
                    {preview?.blank && (
                      <Alert
                        type="warning"
                        showIcon
                        title="The email is empty after cleaning - there is nothing to send."
                      />
                    )}
                    {/* The HTML shown here is the server-sanitised version, i.e. exactly what the provider receives.
                        sandbox="" = no scripts, forms or same-origin access. */}
                    <iframe
                      title="Email preview"
                      sandbox=""
                      srcDoc={`<base target="_blank"><body style="font-family:Arial,sans-serif;font-size:14px;color:#222;margin:16px">${preview?.html ?? ""}</body>`}
                      className="h-[380px] w-full rounded border border-slate-200 bg-white"
                    />
                    <details className="text-xs text-text-secondary">
                      <summary>
                        Plain-text version (sent alongside the email)
                      </summary>
                      <pre className="whitespace-pre-wrap">{preview?.text}</pre>
                    </details>
                  </div>
                ),
              },
            ]}
          />
        ) : (
          <Input.TextArea
            rows={8}
            maxLength={1000}
            showCount
            placeholder="Message text (plain text)"
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        )}
        {channel !== "EMAIL" && !body && drafts.EMAIL && (
          <Button
            size="small"
            onClick={() =>
              setBody(
                htmlToText(
                  bodyForSend("EMAIL", drafts, editorRef.current?.getValue()),
                ).slice(0, 1000),
              )
            }
          >
            Start from the email text
          </Button>
        )}
        {channel === "WHATSAPP" && (
          <p className="text-xs text-text-secondary">
            WhatsApp only delivers business-initiated messages through an
            approved template (WHATSAPP_TEMPLATE_NAME); this text fills its
            single variable.
          </p>
        )}
      </div>

      {complianceBlocked && (
        <Alert type="error" showIcon title="Marketing email is blocked: unsubscribe is not configured"
          description={`${compliance?.problem ?? "Unsubscribe is not configured"}. Every marketing email must contain a working unsubscribe link. Ask whoever manages the server to set it and restart the backend.`} />
      )}
      {hasSelection && (() => {
        if (audiencePreview.isError)
          return <Alert type="warning" showIcon title="Could not check who will receive this. The server still enforces consent and unsubscribes when sending." />;
        if (!audiencePreview.data)
          return <p className="text-sm text-text-secondary" role="status">Checking who will receive this…</p>;
        const sum = audienceSummary(audiencePreview.data, CHANNEL_LABEL[channel].toLowerCase());
        return (
          <Alert
            role="status"
            type={sum.level === "ok" ? "success" : sum.level === "warn" ? "warning" : "error"}
            showIcon
            title={sum.headline}
            description={
              tab === "combined" ? (
                <div className="space-y-2">
                  {sum.reasons.length ? <span>Not included: {sum.reasons.join(" · ")}.</span> : null}
                  <CombinedPreviewDetails data={audiencePreview.data} />
                </div>
              ) : sum.reasons.length ? (
                <span>Not included: {sum.reasons.join(" · ")}. Contacts need explicit marketing consent; unsubscribed contacts are always excluded.</span>
              ) : undefined
            }
          />
        );
      })()}

      <div className="flex justify-end gap-2">
        <Button onClick={() => router.push("/admin/settings/newsletter")}>
          Cancel
        </Button>
        <Button
          type="primary"
          loading={create.isPending}
          disabled={create.isPending || !providerOk || count === 0 || complianceBlocked || eligible === 0}
          onClick={confirmSend}
        >
          Send {CHANNEL_LABEL[channel]}
        </Button>
      </div>
    </div>
  );
}
