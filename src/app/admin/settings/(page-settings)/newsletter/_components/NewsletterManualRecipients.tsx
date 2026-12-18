/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Drawer,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Timeline,
  Tooltip,
} from "antd";
import {
  useAddManualRecipient,
  useDeleteManualRecipient,
  useManualRecipientHistory,
  useManualRecipients,
  useRecordManualConsent,
  useUpdateManualRecipient,
  useWithdrawManualConsent,
  type ManualRecipient,
} from "@/hooks/useNewsletterSources";
import { useNewsletterAccess } from "@/hooks/useNewsletterAccess";
import ManualRecipientsCsvImport from "./ManualRecipientsCsvImport";

// MANUAL BULK E-MAIL: admin-managed addresses, separate from Subscribers. Adding an address is NOT consent:
// an entry is only emailable after consent evidence is recorded, and unsubscribes always win.
export default function NewsletterManualRecipients() {
  const access = useNewsletterAccess();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState("");
  const [consent, setConsent] = useState<
    "NONE" | "OPTED_IN" | "WITHDRAWN" | undefined
  >();
  const [eligibility, setEligibility] = useState<
    "eligible" | "ineligible" | "suppressed" | undefined
  >();
  const list = useManualRecipients({
    page,
    limit,
    search: search || undefined,
    consent,
    eligibility,
  });

  const add = useAddManualRecipient();
  const update = useUpdateManualRecipient();
  const del = useDeleteManualRecipient();
  const record = useRecordManualConsent();
  const withdraw = useWithdrawManualConsent();

  const [addOpen, setAddOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [editing, setEditing] = useState<ManualRecipient | null>(null);
  const [consentFor, setConsentFor] = useState<ManualRecipient | null>(null);
  const [historyFor, setHistoryFor] = useState<string | null>(null);
  const [addForm] = Form.useForm();
  const [editForm] = Form.useForm();
  const [consentForm] = Form.useForm();

  if (!access.canManageManual)
    return (
      <Alert
        type="info"
        showIcon
        title="You do not have permission to manage manual recipients."
      />
    );

  const rows = list.data?.data ?? [];
  const columns: any[] = [
    {
      title: "Email",
      dataIndex: "email",
      render: (v: string) => <span className="break-all">{v}</span>,
    },
    {
      title: "Name",
      dataIndex: "name",
      render: (v: string | null) => v || "—",
    },
    {
      title: "Source label",
      dataIndex: "sourceLabel",
      render: (v: string | null) => v || "—",
    },
    {
      title: "Marketing eligibility",
      render: (_: any, r: ManualRecipient) =>
        r.eligible ? (
          <Tag color="green">Eligible · consent recorded</Tag>
        ) : (
          <Tooltip title={r.ineligibleReason}>
            <Tag
              color={
                r.suppressed
                  ? "red"
                  : r.consentStatus === "WITHDRAWN"
                    ? "volcano"
                    : "default"
              }
            >
              {r.suppressed
                ? "Suppressed (unsubscribed)"
                : r.consentStatus === "WITHDRAWN"
                  ? "Consent withdrawn"
                  : "Not eligible · no consent"}
            </Tag>
          </Tooltip>
        ),
    },
    {
      title: "Added",
      dataIndex: "createdAt",
      render: (v: string) => new Date(v).toLocaleDateString(),
    },
    {
      title: "",
      key: "actions",
      render: (_: any, r: ManualRecipient) => (
        <Space size="small" wrap>
          <Button
            size="small"
            type="link"
            onClick={() => {
              setEditing(r);
              editForm.setFieldsValue({
                email: r.email,
                name: r.name ?? "",
                notes: r.notes ?? "",
                sourceLabel: r.sourceLabel ?? "",
              });
            }}
          >
            Edit
          </Button>
          {access.canManageConsent &&
            !r.suppressed &&
            r.consentStatus !== "OPTED_IN" && (
              <Button
                size="small"
                type="link"
                onClick={() => {
                  setConsentFor(r);
                  consentForm.resetFields();
                }}
              >
                {r.consentStatus === "WITHDRAWN"
                  ? "Re-consent"
                  : "Record consent"}
              </Button>
            )}
          {access.canManageConsent && r.consentStatus === "OPTED_IN" && (
            <Popconfirm
              title="Withdraw this address's marketing consent?"
              onConfirm={() => withdraw.mutate(r.id)}
            >
              <Button size="small" type="link" danger>
                Withdraw
              </Button>
            </Popconfirm>
          )}
          {access.canViewAudit && (
            <Button
              size="small"
              type="link"
              onClick={() => setHistoryFor(r.id)}
            >
              History
            </Button>
          )}
          <Popconfirm
            title="Delete this entry?"
            description="Campaigns keep their history; a queued message to a deleted entry is not sent."
            onConfirm={() => del.mutate(r.id)}
          >
            <Button size="small" type="link" danger>
              Delete
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <Alert
        type="info"
        showIcon
        title="Adding an address does not give permission to market to it"
        description="Manual entries are kept separate from Subscribers. A marketing campaign only sends to an entry after you record how and when the person agreed (Record consent). Anyone who unsubscribed is always excluded."
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="primary"
          onClick={() => {
            addForm.resetFields();
            setAddOpen(true);
          }}
        >
          Add email
        </Button>
        <Button onClick={() => setBulkOpen(true)}>Import CSV</Button>
        <Input.Search
          allowClear
          placeholder="Search email, name, notes"
          className="!w-64"
          onSearch={(v) => {
            setSearch(v.trim());
            setPage(1);
          }}
        />
        <Select
          allowClear
          placeholder="Consent"
          className="!w-40"
          value={consent}
          onChange={(v) => {
            setConsent(v);
            setPage(1);
          }}
          options={[
            { value: "NONE", label: "No consent" },
            { value: "OPTED_IN", label: "Consent recorded" },
            { value: "WITHDRAWN", label: "Withdrawn" },
          ]}
        />
        <Select
          allowClear
          placeholder="Eligibility"
          className="!w-44"
          value={eligibility}
          onChange={(v) => {
            setEligibility(v);
            setPage(1);
          }}
          options={[
            { value: "eligible", label: "Eligible" },
            { value: "ineligible", label: "Not eligible" },
            { value: "suppressed", label: "Suppressed" },
          ]}
        />
      </div>
      <Table
        dataSource={rows}
        columns={columns}
        rowKey="id"
        loading={list.isFetching}
        scroll={{ x: "max-content" }}
        pagination={{
          current: page,
          pageSize: limit,
          total: list.data?.meta?.total ?? 0,
          showSizeChanger: true,
          pageSizeOptions: [20, 50, 100],
          onChange: (p, ps) => {
            setPage(ps !== limit ? 1 : p);
            setLimit(ps);
          },
        }}
        locale={{ emptyText: "No manual recipients yet." }}
      />

      <Modal
        title="Add email"
        open={addOpen}
        onCancel={() => setAddOpen(false)}
        okText="Add"
        confirmLoading={add.isPending}
        onOk={async () => {
          const v = await addForm.validateFields();
          add.mutate(v, { onSuccess: () => setAddOpen(false) });
        }}
      >
        <Form form={addForm} layout="vertical">
          <Form.Item
            name="email"
            label="Email"
            rules={[
              { required: true, type: "email", message: "Enter a valid email" },
            ]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="name" label="Name">
            <Input maxLength={120} />
          </Form.Item>
          <Form.Item
            name="sourceLabel"
            label="Where did this address come from?"
          >
            <Input maxLength={120} placeholder="e.g. trade show 2026" />
          </Form.Item>
          <Form.Item name="notes" label="Notes">
            <Input.TextArea rows={2} maxLength={500} />
          </Form.Item>
        </Form>
      </Modal>

      <ManualRecipientsCsvImport open={bulkOpen} onClose={() => setBulkOpen(false)} />

      <Modal
        title="Edit manual recipient"
        open={!!editing}
        onCancel={() => setEditing(null)}
        okText="Save"
        confirmLoading={update.isPending}
        onOk={async () => {
          if (!editing) return; // Guard check
          const v = await editForm.validateFields();
          update.mutate(
            { id: editing.id, ...v },
            { onSuccess: () => setEditing(null) },
          );
        }}
      >
        <Form form={editForm} layout="vertical">
          <Form.Item
            name="email"
            label="Email"
            rules={[{ required: true, type: "email" }]}
            extra="Changing the address removes any recorded consent: a new address never inherits it."
          >
            <Input />
          </Form.Item>
          <Form.Item name="name" label="Name">
            <Input maxLength={120} />
          </Form.Item>
          <Form.Item name="sourceLabel" label="Source label">
            <Input maxLength={120} />
          </Form.Item>
          <Form.Item name="notes" label="Notes">
            <Input.TextArea rows={2} maxLength={500} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`Record consent: ${consentFor?.email ?? ""}`}
        open={!!consentFor}
        onCancel={() => setConsentFor(null)}
        okText="Record consent"
        confirmLoading={record.isPending}
        onOk={async () => {
          if (!consentFor) return; // Guard check
          const v = await consentForm.validateFields();
          record.mutate(
            {
              id: consentFor.id,
              note: v.note,
              reconsent:
                consentFor.consentStatus === "WITHDRAWN" ? true : undefined,
            },
            { onSuccess: () => setConsentFor(null) },
          );
        }}
      >
        <Form form={consentForm} layout="vertical">
          <Form.Item
            name="note"
            label="Evidence: how, when and where did this person agree to receive marketing email?"
            rules={[
              {
                required: true,
                min: 10,
                message: "Describe the evidence (at least 10 characters)",
              },
            ]}
          >
            <Input.TextArea
              rows={3}
              maxLength={300}
              placeholder="e.g. Signed paper form at the 12 March trade show"
            />
          </Form.Item>
          <Form.Item
            name="confirm"
            valuePropName="checked"
            rules={[
              {
                validator: (_, v) =>
                  v
                    ? Promise.resolve()
                    : Promise.reject(
                        new Error("Confirm that you hold this evidence"),
                      ),
              },
            ]}
          >
            <Checkbox>
              I confirm this person gave explicit permission and I can show the
              evidence.
            </Checkbox>
          </Form.Item>
        </Form>
      </Modal>

      <ManualHistory id={historyFor} onClose={() => setHistoryFor(null)} />
    </div>
  );
}
function ManualHistory({
  id,
  onClose,
}: {
  id: string | null;
  onClose: () => void;
}) {
  const q = useManualRecipientHistory(id);

  if (!id) return null;

  const rows: any[] = q.data?.data ?? [];
  return (
    <Drawer title="Audit history" open={!!id} onClose={onClose} width={420}>
      <Timeline
        items={rows.map((e) => ({
          children: (
            <div className="text-sm">
              <strong>
                {String(e.action)
                  .replace("newsletter.manual_recipient.", "")
                  .replace(/_/g, " ")}
              </strong>
              <div className="text-xs text-text-secondary">
                {new Date(e.createdAt).toLocaleString()}
                {e.actorId ? ` · admin ${String(e.actorId).slice(0, 8)}` : ""}
              </div>
            </div>
          ),
        }))}
      />
      {!q.isLoading && rows.length === 0 && (
        <p className="text-sm text-text-secondary">No history.</p>
      )}
    </Drawer>
  );
}
