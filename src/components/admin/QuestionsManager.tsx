/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button, Input, Modal, Popconfirm, Select, Table, Tag } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import { usePermissions } from "@/hooks/usePermissions";
import {
  useAdminQuestions,
  useCreateQuestion,
  useDeleteQuestion,
  useUpdateQuestion,
  type QuestionSource,
  type QuestionStatus,
  type Target,
} from "@/hooks/useQuestions";

const PAGE_SIZE = 10;
const STATUS_COLOR: Record<QuestionStatus, string> = { PENDING: "gold", APPROVED: "green", HIDDEN: "default" };

// Customer Q&A management, shared by the admin "Questions" page (no target: every question,
// with filters), the product form's FAQ tab and the category form (target = that product /
// category). Deliberately uses NO <form> element: it is rendered inside the product form, and a
// nested form's submit would bubble to it through the React tree.
export default function QuestionsManager({ target, global = false }: { target?: Target; global?: boolean }) {
  const { hasPermission } = usePermissions();
  const canManage = hasPermission("questions.manage");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [status, setStatus] = useState<QuestionStatus | undefined>();
  const [kind, setKind] = useState<"product" | "category" | "global" | undefined>();
  const [unanswered, setUnanswered] = useState(false);
  const [source, setSource] = useState<QuestionSource | undefined>();

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const { data, isLoading, isFetching, isError, refetch } = useAdminQuestions({
    page,
    limit: PAGE_SIZE,
    ...(target ?? {}),
    target: target ? undefined : global ? "global" : kind,
    status,
    source,
    unanswered: unanswered || undefined,
    search: debounced || undefined,
  });
  const create = useCreateQuestion();
  const update = useUpdateQuestion();
  const del = useDeleteQuestion();

  // edit / create dialog
  const [dialog, setDialog] = useState<null | { id?: string; question: string; answer: string; status: QuestionStatus }>(null);
  const saving = create.isPending || update.isPending;
  const answerMissing = !!dialog && dialog.status === "APPROVED" && !dialog.answer.trim();

  const save = () => {
    if (!dialog || saving) return;
    if (dialog.question.trim().length < 3) return;
    if (answerMissing) return;
    const done = { onSuccess: () => setDialog(null) };
    if (dialog.id) {
      update.mutate({ id: dialog.id, question: dialog.question.trim(), answer: dialog.answer.trim(), status: dialog.status }, done);
    } else if (target || global) {
      create.mutate({ ...(target ?? {}), question: dialog.question.trim(), answer: dialog.answer.trim(), status: dialog.status }, done);
    }
  };

  const columns: any[] = [
    {
      title: "Question",
      key: "q",
      render: (_: unknown, r: any) => (
        <div className="max-w-md space-y-1">
          <p className="font-medium">
            <Tag color={r.source === "ADMIN_FAQ" ? "orange" : "blue"} className="!mr-2">
              {r.source === "ADMIN_FAQ" ? "Official FAQ" : "Customer"}
            </Tag>
            {r.question}
          </p>
          <p className="text-xs text-text-muted">
            {r.askerName}
            {r.askerEmail ? ` · ${r.askerEmail}` : ""} · {new Date(r.createdAt).toLocaleDateString("en-GB")}
          </p>
          {r.answer ? (
            <p className="whitespace-pre-line text-sm text-text-secondary/80">{r.answer}</p>
          ) : (
            <Tag color="red">Unanswered</Tag>
          )}
        </div>
      ),
    },
    ...(target || global
      ? []
      : [
          {
            title: "About",
            key: "about",
            width: 200,
            render: (_: unknown, r: any) =>
              r.product ? (
                <Link href={`/products/${r.product.slug}`} target="_blank" className="hover:text-primary">
                  Product: {r.product.name}
                </Link>
              ) : r.category ? (
                <Link href={`/categories/${r.category.slug}`} target="_blank" className="hover:text-primary">
                  Category: {r.category.name}
                </Link>
              ) : (
                <Tag>General FAQ</Tag>
              ),
          },
        ]),
    {
      title: "Status",
      key: "status",
      width: 110,
      render: (_: unknown, r: any) => <Tag color={STATUS_COLOR[r.status as QuestionStatus]}>{r.status}</Tag>,
    },
    ...(canManage
      ? [
          {
            title: "Action",
            key: "action",
            width: 210,
            render: (_: unknown, r: any) => (
              <div className="flex flex-wrap gap-2">
                <Button size="small" onClick={() => setDialog({ id: r.id, question: r.question, answer: r.answer ?? "", status: r.status })}>
                  {r.answer ? "Edit" : "Answer"}
                </Button>
                {r.status === "HIDDEN" ? (
                  <Button size="small" disabled={!r.answer || update.isPending} onClick={() => update.mutate({ id: r.id, status: "APPROVED" })}>
                    Show
                  </Button>
                ) : (
                  <Button size="small" disabled={update.isPending} onClick={() => update.mutate({ id: r.id, status: "HIDDEN" })}>
                    Hide
                  </Button>
                )}
                <Popconfirm title="Delete this question?" okText="Delete" okButtonProps={{ danger: true }} onConfirm={() => del.mutate(r.id)}>
                  <Button size="small" danger loading={del.isPending && del.variables === r.id}>
                    Delete
                  </Button>
                </Popconfirm>
              </div>
            ),
          },
        ]
      : []),
  ];

  const filtered = !!debounced || !!status || unanswered || !!kind || !!source;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Input allowClear prefix={<SearchOutlined />} placeholder="Search questions, answers, names…" value={search} onChange={(e) => setSearch(e.target.value)} className="!w-64" />
        {!target && !global && (
          <Select allowClear placeholder="Product or category" value={kind} onChange={(v) => { setKind(v); setPage(1); }} className="!w-44" options={[{ value: "product", label: "Product questions" }, { value: "category", label: "Category questions" }, { value: "global", label: "General FAQ questions" }]} />
        )}
        <Select allowClear placeholder="Status" value={status} onChange={(v) => { setStatus(v); setPage(1); }} className="!w-36" options={(["PENDING", "APPROVED", "HIDDEN"] as const).map((s) => ({ value: s, label: s }))} />
        <Select allowClear placeholder="FAQ or customer" value={source} onChange={(v) => { setSource(v); setPage(1); }} className="!w-40" options={[{ value: "ADMIN_FAQ", label: "Official FAQ" }, { value: "CUSTOMER", label: "Customer questions" }]} />
        <Button type={unanswered ? "primary" : "default"} onClick={() => { setUnanswered((u) => !u); setPage(1); }}>
          Unanswered only{data?.meta?.unanswered ? ` (${data.meta.unanswered})` : ""}
        </Button>
        {(target || global) && canManage && (
          <Button type="primary" className="ml-auto" onClick={() => setDialog({ question: "", answer: "", status: "APPROVED" })}>
            Add FAQ
          </Button>
        )}
      </div>

      {isError ? (
        <p role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          Could not load questions. <button type="button" className="underline" onClick={() => refetch()}>Try again</button>
        </p>
      ) : (
        <Table
          size="small"
          rowKey="id"
          loading={isLoading || isFetching}
          columns={columns}
          dataSource={data?.data ?? []}
          locale={{ emptyText: filtered ? "No question matches these filters." : target || global ? "No questions yet. Customer questions appear here; use “Add FAQ” to publish your own." : "No customer questions yet." }}
          pagination={{ current: page, pageSize: PAGE_SIZE, total: data?.meta.total ?? 0, showSizeChanger: false, onChange: setPage, hideOnSinglePage: true }}
        />
      )}

      <Modal
        open={!!dialog}
        title={dialog?.id ? "Answer / edit question" : "Add FAQ"}
        okText="Save"
        confirmLoading={saving}
        okButtonProps={{ disabled: !dialog || dialog.question.trim().length < 3 || answerMissing }}
        onOk={save}
        onCancel={() => !saving && setDialog(null)}
        destroyOnHidden
        width={640}
      >
        {dialog && (
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-sm font-medium">Question</label>
              <Input.TextArea rows={2} maxLength={500} showCount value={dialog.question} onChange={(e) => setDialog({ ...dialog, question: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Answer</label>
              <Input.TextArea rows={5} maxLength={3000} showCount value={dialog.answer} onChange={(e) => setDialog({ ...dialog, answer: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Status</label>
              <Select
                value={dialog.status}
                onChange={(v) => setDialog({ ...dialog, status: v })}
                className="!w-48"
                options={[
                  { value: "APPROVED", label: "Approved (public)" },
                  { value: "PENDING", label: "Pending (not public)" },
                  { value: "HIDDEN", label: "Hidden (not public)" },
                ]}
              />
              {answerMissing && <p className="mt-1 text-sm text-red-600">Write an answer before approving.</p>}
              {!dialog.id && null}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
