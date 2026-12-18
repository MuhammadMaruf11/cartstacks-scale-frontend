/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  DatePicker,
  Input,
  Modal,
  Select,
  Skeleton,
  Table,
  Tag,
} from "antd";
import type { ColumnsType, TablePaginationConfig } from "antd/es/table";
import type { SorterResult } from "antd/es/table/interface";
import {
  DownloadOutlined,
  EyeOutlined,
  FileAddOutlined,
  MailOutlined,
  PrinterOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import GenerateInvoicesModal from "./GenerateInvoicesModal";
import {
  useInvoiceDeliveries,
  useInvoiceDetail,
  useInvoices,
} from "@/hooks/usePaymentsInvoices";
import InvoiceSendModal from "@/components/admin/invoice-send/InvoiceSendModal";
import { canSendInvoices, type DeliveryBadge } from "@/lib/invoiceSend";
import InvoiceExportModal from "@/components/admin/invoice-export/InvoiceExportModal";
import { notify } from "@/lib/notify";
import { saveBlob } from "@/lib/saveBlob";
import {
  InvoiceExportError,
  invoiceExportService,
  printPdfBlob,
} from "@/services/invoiceExportService";
import {
  EXPORT_MAX_INVOICES,
  allowedFormats,
  buildExportRequest,
  emptySelection,
  filterKeyOf,
  leaveAllMatching,
  newRequestId,
  outcomeText,
  reconcileOnFilterChange,
  selectAllMatching,
  selectionSummary,
  setSelectedIds,
  type ExportFormat,
  type ExportSelection,
} from "@/lib/invoiceExport";
import { useOrderPlatforms } from "@/hooks/useOrders";
import { useDebounce } from "@/hooks/useDebounce";
import { usePermissions } from "@/hooks/usePermissions";
import { deriveInvoiceAccess } from "@/lib/invoiceAccess";
import {
  INVOICE_SORT_FIELDS,
  ORDER_STATUS_OPTIONS,
  PAGE_SIZE_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
  applyFilterChange,
  applyTableChange,
  buildInvoiceExportFilter,
  buildInvoiceParams,
  exportFilterIdentity,
  dueText,
  initialListState,
  paidText,
  sortOrderFor,
  tk,
  type InvoiceListRow,
  type InvoiceViewDto,
  type ListState,
} from "@/lib/invoiceList";

// PHASE 12C-A-F1 - Invoice Management.
//  * Search, filters, sorting and pagination all run on the SERVER (GET /invoices); this component only holds the controls.
//  * "Generate invoices" picks from the orders that can be invoiced right now (GET /invoices/eligible-orders).
//  * 12CC: preview, download, print and every bulk export (combined PDF, ZIP of separate PDFs, print) go through POST /invoice-export/*,
//    the SAME renderer and rules as the All Orders export. Selection survives paging, is dropped when the filters change, and the bars
//    always show "N selected" next to "M match the current filters".

const PAYMENT_TAG_COLOR: Record<string, string> = {
  PAID: "green",
  PARTIALLY_PAID: "gold",
  UNPAID: "default",
  REFUNDED: "purple",
  FAILED: "red",
};

const DELIVERY_COLOR: Record<string, string> = {
  SENT: "green",
  FAILED: "red",
  UNKNOWN: "volcano",
  SENDING: "gold",
};
const DELIVERY_LABEL: Record<string, string> = {
  SENT: "Emailed",
  FAILED: "Email failed",
  UNKNOWN: "Not confirmed",
  SENDING: "Sending",
};

// 12CE: the newest email delivery of the invoice. "Emailed" only ever means the mail server accepted it.
const DeliveryTag = ({ badge }: { badge?: DeliveryBadge }) =>
  badge ? (
    <div className="leading-tight" title={badge.errorMessage ?? undefined}>
      <Tag color={DELIVERY_COLOR[badge.status] ?? "default"} className="!mr-0">
        {DELIVERY_LABEL[badge.status] ?? badge.status}
      </Tag>
      <div className="text-xs text-text-secondary mt-0.5">
        {badge.recipient ?? ""}
      </div>
    </div>
  ) : (
    <span className="text-xs text-text-secondary">Not sent</span>
  );

const InvoicesComp = () => {
  const [state, setState] = useState<ListState>(initialListState());
  const debouncedSearch = useDebounce(state.search, 350);
  // the request uses the debounced search; every other control applies immediately
  const params = useMemo(
    () => buildInvoiceParams({ ...state, search: debouncedSearch }),
    [state, debouncedSearch],
  );

  const { data, isLoading, isFetching, isError, refetch } = useInvoices(params);
  const platforms = useOrderPlatforms();
  const { hasPermission, isLoading: permsLoading } = usePermissions();
  // 12C-A-F3: dedicated invoice permissions (the server enforces the same keys on every route)
  const {
    canView,
    canManage: canGenerate,
    canExport,
    canPrint,
  } = deriveInvoiceAccess(hasPermission);
  // 12CE: sending is its own permission (the server enforces invoices.send + invoices.view on every send route)
  const canSend = canSendInvoices("INVOICES", hasPermission);

  const [previewId, setPreviewId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pdf, setPdf] = useState<{
    url: string | null;
    loading: boolean;
    error: string | null;
  }>({ url: null, loading: false, error: null });
  const [sel, setSel] = useState<ExportSelection>(emptySelection());
  const [exportDlg, setExportDlg] = useState<{
    format: ExportFormat;
    selection: ExportSelection;
  } | null>(null);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [sendDlg, setSendDlg] = useState<ExportSelection | null>(null);
  const detail = useInvoiceDetail(previewId);

  const payload = (data as any)?.data ?? data;
  const rows: InvoiceListRow[] = Array.isArray(payload?.data)
    ? payload.data
    : [];
  const meta = payload?.meta ?? {
    total: 0,
    page: state.page,
    limit: state.pageSize,
  };
  const deliveriesQuery = useInvoiceDeliveries(
    rows.map((r) => r.id),
    canView,
  );
  const deliveries: Record<string, DeliveryBadge> =
    (((deliveriesQuery.data as any)?.data ?? deliveriesQuery.data) as Record<
      string,
      DeliveryBadge
    >) ?? {};
  const view: InvoiceViewDto | undefined = (
    (detail.data as any)?.data ?? detail.data
  )?.view;

  const rawPlatforms = (platforms.data as any)?.data ?? platforms.data;
  const platformList: Array<{ key: string; name: string; orderCount: number }> =
    Array.isArray(rawPlatforms)
      ? rawPlatforms
      : Array.isArray(rawPlatforms?.data)
        ? rawPlatforms.data
        : [];

  // 12CC: selection + export. The filter is derived from the list's own params, so "all matching" is exactly what the list shows.
  const formats = allowedFormats("INVOICES", hasPermission);
  const selectable = formats.length > 0 || canSend; // 12CE: a user who may only send still selects rows
  const exportFilter = useMemo(
    () => buildInvoiceExportFilter({ ...state, search: debouncedSearch }),
    [state, debouncedSearch],
  );
  const filterKey = useMemo(
    () => filterKeyOf(exportFilterIdentity(exportFilter)),
    [exportFilter],
  );
  const pageIds = rows.map((r) => r.id);
  const summary = selectionSummary(sel, meta.total, "invoice");
  // a selection made under other filters must not survive them (it would export rows the user can no longer see)
  useEffect(() => {
    setSel((s) => reconcileOnFilterChange(s, filterKey));
  }, [filterKey]);

  // single invoice preview: the server's PDF (same renderer as every export); nothing is issued or logged
  useEffect(() => {
    if (!previewId) return;
    let url: string | null = null;
    let cancelled = false;
    setPdf({ url: null, loading: true, error: null });
    invoiceExportService
      .preview(
        buildExportRequest({
          source: "INVOICES",
          selection: { ids: [previewId], allMatching: false, filterKey: null },
          filter: {},
          format: "COMBINED_PDF",
        }),
      )
      .then((r) => {
        url = r.url;
        if (cancelled) URL.revokeObjectURL(r.url);
        else setPdf({ url: r.url, loading: false, error: null });
      })
      .catch(
        (e) =>
          !cancelled &&
          setPdf({
            url: null,
            loading: false,
            error:
              e instanceof InvoiceExportError
                ? e.parsed.message
                : "Could not create the preview.",
          }),
      );
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [previewId]);

  // one invoice: download or print, through the same export endpoint as the bulk actions
  const singleExport = async (
    id: string,
    invoiceNumber: string,
    format: ExportFormat,
  ) => {
    if (busyId) return;
    setBusyId(id);
    try {
      const out = await invoiceExportService.download(
        buildExportRequest({
          source: "INVOICES",
          selection: { ids: [id], allMatching: false, filterKey: null },
          filter: {},
          format,
          requestId: newRequestId(),
        }),
        format,
        1,
      );
      if (format === "PRINT") printPdfBlob(out.blob);
      else saveBlob(out.blob, out.fileName || `${invoiceNumber}.pdf`);
      notify.success(outcomeText(out.outcome, format));
    } catch (e) {
      notify.error(
        e instanceof InvoiceExportError
          ? e.parsed.message
          : "Could not export the invoice.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const patch = (p: Partial<ListState>) =>
    setState((s) => applyFilterChange(s, p));
  const filtersActive = !!(
    state.search ||
    state.paymentStatus ||
    state.orderStatus ||
    state.platform ||
    state.dateFrom ||
    state.dateTo
  );

  const columns: ColumnsType<InvoiceListRow> = [
    {
      title: "Invoice No",
      dataIndex: "invoiceNumber",
      key: "invoiceNumber",
      width: 170,
      sorter: true,
      sortOrder: sortOrderFor(state, "invoiceNumber"),
    },
    {
      title: "Date",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 120,
      sorter: true,
      sortOrder: sortOrderFor(state, "createdAt"),
      render: (d: string) =>
        new Date(d).toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          timeZone: "Asia/Dhaka",
        }),
    },
    {
      title: "Order No",
      dataIndex: "orderNumber",
      key: "orderNumber",
      width: 140,
      sorter: true,
      sortOrder: sortOrderFor(state, "orderNumber"),
    },
    {
      title: "Platform",
      key: "platform",
      width: 150,
      render: (_: unknown, r) => (
        <div className="leading-tight">
          <div>{r.platform.name}</div>
          {r.platform.orderId && r.platform.orderId !== r.orderNumber && (
            <div className="text-xs text-text-secondary">
              {r.platform.orderId}
            </div>
          )}
        </div>
      ),
    },
    {
      title: "Customer",
      key: "customerName",
      width: 180,
      sorter: true,
      sortOrder: sortOrderFor(state, "customerName"),
      render: (_: unknown, r) => (
        <div className="leading-tight">
          <div>{r.customerName || "—"}</div>
          <div className="text-xs text-text-secondary">{r.customerPhone}</div>
        </div>
      ),
    },
    {
      title: "Total",
      key: "total",
      width: 130,
      align: "right",
      sorter: true,
      sortOrder: sortOrderFor(state, "total"),
      render: (_: unknown, r) => tk(r.totals.totalCents),
    },
    {
      title: "Paid",
      key: "paid",
      width: 150,
      align: "right",
      render: (_: unknown, r) => paidText(r.totals),
    },
    {
      title: "Due",
      key: "due",
      width: 130,
      align: "right",
      render: (_: unknown, r) => dueText(r.totals),
    },
    {
      title: "Payment",
      key: "paymentStatus",
      width: 160,
      sorter: true,
      sortOrder: sortOrderFor(state, "paymentStatus"),
      render: (_: unknown, r) => (
        <div className="leading-tight">
          <Tag
            color={PAYMENT_TAG_COLOR[r.payment.status] ?? "default"}
            className="!mr-0"
          >
            {r.payment.statusLabel}
          </Tag>
          {r.payment.method && (
            <div className="text-xs text-text-secondary mt-0.5">
              {r.payment.method}
            </div>
          )}
        </div>
      ),
    },
    ...(canView
      ? [
          {
            title: "Email",
            key: "delivery",
            width: 150,
            render: (_: unknown, r: InvoiceListRow) => (
              <DeliveryTag badge={deliveries[r.id]} />
            ),
          },
        ]
      : []),
    {
      title: "Actions",
      key: "actions",
      width: 110,
      fixed: "right",
      render: (_: unknown, r) => (
        <div className="flex gap-2">
          <Button
            icon={<EyeOutlined />}
            aria-label={`Preview ${r.invoiceNumber}`}
            onClick={() => setPreviewId(r.id)}
          />
          {canExport && (
            <Button
              icon={<DownloadOutlined />}
              aria-label={`Download ${r.invoiceNumber}`}
              loading={busyId === r.id}
              onClick={() =>
                void singleExport(r.id, r.invoiceNumber, "COMBINED_PDF")
              }
            />
          )}
        </div>
      ),
    },
  ];

  const rowSelection = selectable
    ? {
        selectedRowKeys: sel.allMatching ? pageIds : sel.ids,
        preserveSelectedRowKeys: true,
        onChange: (keys: React.Key[]) => {
          const selectedKeys = keys.filter(
            (key): key is string | number =>
              typeof key === "string" || typeof key === "number",
          );
          if (sel.allMatching) {
            setSel(leaveAllMatching(sel, pageIds, selectedKeys, filterKey));
            return;
          }
          const r = setSelectedIds(sel, selectedKeys, filterKey);
          if (r.refused)
            notify.warning(
              `You can select at most ${EXPORT_MAX_INVOICES} invoices for one export.`,
            );
          else setSel(r.selection);
        },
      }
    : undefined;

  const onTableChange = (
    p: TablePaginationConfig,
    _f: unknown,
    sorter: SorterResult<InvoiceListRow> | SorterResult<InvoiceListRow>[],
  ) => {
    const one = Array.isArray(sorter) ? sorter[0] : sorter;
    setState((s) =>
      applyTableChange(
        s,
        { current: p.current, pageSize: p.pageSize },
        one as any,
        INVOICE_SORT_FIELDS,
      ),
    );
  };

  // 12C-A-F3: without invoices.view the page shows a plain notice (the API answers 403 to every invoice list / detail call)
  if (!permsLoading && !canView) {
    return (
      <Alert
        type="warning"
        showIcon
        title="You don't have permission to view invoices."
        description="Ask a Super Admin to grant the “invoices.view” permission to your role."
      />
    );
  }
  return (
    <div className="admin-card">
      {/* Controls */}
      <div className="flex flex-wrap gap-2 mb-4 items-center">
        <Input.Search
          allowClear
          className="!w-72"
          placeholder="Invoice no, order no, platform order id, customer, phone"
          value={state.search}
          onChange={(e) =>
            setState((s) => applyFilterChange(s, { search: e.target.value }))
          }
        />
        <Select
          allowClear
          placeholder="Payment status"
          className="!w-40"
          value={state.paymentStatus}
          onChange={(v) => patch({ paymentStatus: v })}
          options={[...PAYMENT_STATUS_OPTIONS]}
        />
        <Select
          allowClear
          placeholder="Order status"
          className="!w-40"
          value={state.orderStatus}
          onChange={(v) => patch({ orderStatus: v })}
          options={[...ORDER_STATUS_OPTIONS]}
        />
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="Platform"
          className="!w-44"
          loading={platforms.isLoading}
          value={state.platform}
          onChange={(v) => patch({ platform: v })}
          options={platformList.map((p) => ({ value: p.name, label: p.name }))}
        />
        <DatePicker.RangePicker
          allowClear
          value={[
            state.dateFrom ? dayjs(state.dateFrom) : null,
            state.dateTo ? dayjs(state.dateTo) : null,
          ]}
          onChange={(v) =>
            patch({
              dateFrom: v?.[0] ? v[0].format("YYYY-MM-DD") : undefined,
              dateTo: v?.[1] ? v[1].format("YYYY-MM-DD") : undefined,
            })
          }
        />
        {filtersActive && (
          <Button
            onClick={() =>
              setState((s) => ({ ...initialListState(), pageSize: s.pageSize }))
            }
          >
            Clear filters
          </Button>
        )}
        <div className="flex-1" />
        {canGenerate && (
          <Button
            type="primary"
            icon={<FileAddOutlined />}
            onClick={() => setGenerateOpen(true)}
          >
            Generate invoices
          </Button>
        )}
      </div>

      {isError && (
        <Alert
          type="error"
          showIcon
          className="mb-3"
          title="Could not load invoices."
          action={
            <Button size="small" onClick={() => refetch()}>
              Retry
            </Button>
          }
        />
      )}

      {/* 12CC bar: selected vs matching, select-all-matching, bulk actions (the dialog re-checks everything on the server) */}
      {selectable && (
        <div
          className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-border-subtle bg-surface-bg px-3 py-2"
          role="region"
          aria-label="Invoice export"
        >
          <p aria-live="polite" className="text-sm text-text-secondary">
            <span className="font-semibold text-text-primary">
              {summary.selected} selected
            </span>
            {summary.matching !== null
              ? ` · ${summary.matching} invoice${summary.matching === 1 ? "" : "s"} match the current filters`
              : ""}
            {sel.allMatching
              ? " · all of them are selected"
              : summary.matching !== null &&
                  summary.selected < summary.matching &&
                  summary.selected > 0
                ? ` · the other ${summary.matching - summary.selected} are NOT selected`
                : ""}
          </p>
          {summary.canSelectAllMatching && (
            <Button
              size="small"
              type="link"
              onClick={() => {
                const r = selectAllMatching(sel, filterKey, meta.total);
                if (r.refused)
                  notify.warning(
                    `One export holds at most ${EXPORT_MAX_INVOICES} invoices.`,
                  );
                else setSel(r.selection);
              }}
            >
              Select all {meta.total} matching
            </Button>
          )}
          {summary.matchingTooMany && (
            <span className="text-xs text-amber-700">
              {meta.total} match; one export holds at most {EXPORT_MAX_INVOICES}
              . Narrow the filters.
            </span>
          )}
          {summary.selected > 0 && (
            <Button size="small" onClick={() => setSel(emptySelection())}>
              Clear selection
            </Button>
          )}
          <div className="flex-1" />
          <Button
            icon={<DownloadOutlined />}
            disabled={
              summary.selected === 0 || !formats.includes("COMBINED_PDF")
            }
            onClick={() =>
              setExportDlg({ format: "COMBINED_PDF", selection: sel })
            }
          >
            Download PDF
          </Button>
          <Button
            disabled={
              summary.selected === 0 || !formats.includes("SEPARATE_ZIP")
            }
            onClick={() =>
              setExportDlg({ format: "SEPARATE_ZIP", selection: sel })
            }
          >
            ZIP of PDFs
          </Button>
          {formats.includes("PRINT") && (
            <Button
              icon={<PrinterOutlined />}
              disabled={summary.selected === 0}
              onClick={() => setExportDlg({ format: "PRINT", selection: sel })}
            >
              Print selected
            </Button>
          )}
          {canSend && (
            <Button
              icon={<MailOutlined />}
              disabled={summary.selected === 0}
              onClick={() => setSendDlg(sel)}
            >
              Send by email
            </Button>
          )}
        </div>
      )}

      <Table<InvoiceListRow>
        columns={columns}
        dataSource={rows}
        rowKey="id"
        rowSelection={rowSelection}
        loading={isLoading || isFetching}
        scroll={{ x: 1300 }}
        onChange={onTableChange as any}
        locale={{
          emptyText: filtersActive
            ? "No invoices match these filters."
            : "No invoices yet.",
        }}
        pagination={{
          current: meta.page,
          pageSize: meta.limit,
          total: meta.total,
          showSizeChanger: true,
          pageSizeOptions: PAGE_SIZE_OPTIONS.map(String),
          showTotal: (t, [from, to]) =>
            t ? `${from}-${to} of ${t}` : "0 invoices",
        }}
      />

      {/* Preview: the server's PDF (the same renderer as every export). Nothing is issued or logged by a preview. */}
      <Modal
        title={
          <div className="flex justify-between items-center pr-8">
            <span className="text-lg font-bold">
              Invoice Preview
              {view?.invoiceNumber ? ` — ${view.invoiceNumber}` : ""}
            </span>
            <div className="flex gap-2">
              {canExport && (
                <Button
                  icon={<DownloadOutlined />}
                  disabled={!pdf.url}
                  loading={!!previewId && busyId === previewId}
                  onClick={() =>
                    previewId &&
                    void singleExport(
                      previewId,
                      view?.invoiceNumber ?? "invoice",
                      "COMBINED_PDF",
                    )
                  }
                >
                  PDF
                </Button>
              )}
              {canPrint && (
                <Button
                  type="primary"
                  icon={<PrinterOutlined />}
                  disabled={!pdf.url}
                  onClick={() =>
                    previewId &&
                    void singleExport(
                      previewId,
                      view?.invoiceNumber ?? "invoice",
                      "PRINT",
                    )
                  }
                  className="bg-primary"
                >
                  Print
                </Button>
              )}
            </div>
          </div>
        }
        open={!!previewId}
        onCancel={() => setPreviewId(null)}
        footer={null}
        width={900}
        destroyOnHidden
      >
        {pdf.loading ? (
          <Skeleton active paragraph={{ rows: 10 }} />
        ) : pdf.error || !pdf.url ? (
          <Alert
            type="error"
            showIcon
            title={pdf.error ?? "Could not load this invoice."}
            action={
              <Button size="small" onClick={() => detail.refetch()}>
                Retry
              </Button>
            }
          />
        ) : (
          <iframe
            title="Invoice PDF preview"
            src={pdf.url}
            className="h-[70vh] w-full rounded border border-border-subtle"
          />
        )}
      </Modal>

      {exportDlg && (
        <InvoiceExportModal
          open
          source="INVOICES"
          selection={exportDlg.selection}
          filter={exportFilter}
          matchingTotal={meta.total}
          pageIds={pageIds}
          initialFormat={exportDlg.format}
          allowedFormats={formats}
          onClose={() => setExportDlg(null)}
        />
      )}

      {sendDlg && (
        <InvoiceSendModal
          open
          source="INVOICES"
          selection={sendDlg}
          filter={exportFilter}
          matchingTotal={meta.total}
          onClose={() => setSendDlg(null)}
        />
      )}

      {canGenerate && (
        <GenerateInvoicesModal
          open={generateOpen}
          onClose={() => setGenerateOpen(false)}
        />
      )}
    </div>
  );
};

export default InvoicesComp;
