/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { notify } from "@/lib/notify";
import OrderFilters, { OrderFilterValues } from "./OrderFilters";
import DeletedOrdersComp from "./DeletedOrdersComp";
import OrderTable, { OrderRow } from "./OrderTable";
import { useOrders } from "@/hooks/useOrders";
import { useDebounce } from "@/hooks/useDebounce";
import { LABEL_TO_STATUS } from "../types/orderStatusMap";
import { usePermissions } from "@/hooks/usePermissions";
import { useOrderAccess } from "@/hooks/useOrderAccess";
import { Alert, Button, Input, Segmented, Tooltip } from "antd";
import type { MenuProps } from "antd";
import BulkActionBar from "@/components/admin/bulk/BulkActionBar";
import PrintDocumentModal from "@/components/admin/print/PrintDocumentModal";
import { PRINT_LABEL, printDocumentTypesFor, type PrintDocumentType } from "@/lib/printDocuments";
import BulkReviewModal from "@/components/admin/bulk/BulkReviewModal";
import InvoiceExportModal from "@/components/admin/invoice-export/InvoiceExportModal";
import InvoiceSendModal from "@/components/admin/invoice-send/InvoiceSendModal";
import { canSendInvoices } from "@/lib/invoiceSend";
import OrderPdfExportModal from "@/components/admin/order-pdf-export/OrderPdfExportModal";
import { canExportOrdersPdf, type PdfSelection } from "@/lib/orderPdfExport";
import {
  EXPORT_MAX_INVOICES,
  FORMAT_LABEL,
  allowedFormats,
  type ExportFormat,
  type ExportSelection,
} from "@/lib/invoiceExport";
import BulkEditOrdersModal from "./BulkEditOrdersModal";
import {
  applySelection,
  BULK_MAX_ORDERS,
  describeScope,
} from "@/lib/bulkSelection";
import {
  BULK_STATUS_DESTRUCTIVE,
  BULK_STATUS_LABEL,
  BULK_STATUS_NOTE,
  bulkMenuState,
  type BulkStatusTarget,
} from "@/lib/orderActions";
import { cleanDeleteReason, DELETE_REASON_MAX } from "@/lib/orderDelete";
import { apiErrorMessage } from "@/lib/apiError";
import {
  bulkOrderDelete,
  bulkOrderEdit,
  bulkOrderPayment,
  bulkOrderStatus,
  exportOrdersCsv,
  type BulkOrderEditChanges,
  type BulkOrderTarget,
} from "@/services/bulkService";

// Bulk actions (Phase 11EG): status, payment, edit fields / assign platform, delete, CSV export, plus a courier PLACEHOLDER.
// Every write goes through an order-by-order review (a dry run) and then through the same single-order logic on the server,
// so stock, payment and per-action permissions are exactly the single-order ones; orders that cannot take the action are
// skipped and listed with a reason. Reopening finished orders and refunds/partial payments stay single-order actions.
type PendingAction =
  | { kind: "status"; target: BulkStatusTarget }
  | { kind: "payment" }
  | { kind: "delete" }
  | { kind: "edit"; changes: BulkOrderEditChanges; title: string };

interface OrderCompProps {
  // 11EK: "deleted" opens the Deleted Orders view (restore) inside the same All Orders screen.
  initialView?: "active" | "deleted";
  // 11EK: status filter pre-selected from All Orders ?status= (old per-status URLs redirect there). Backend enum value.
  initialStatus?: string;
  // Lowercase-hyphenated status label (e.g. "ready-to-ship"), matching this
  // admin UI's existing routes. Omit to show every status ("All Orders").
  statusLabel?: string;
}

const EMPTY: OrderFilterValues = { search: "" };

const OrderComp = ({
  statusLabel,
  initialView,
  initialStatus,
}: OrderCompProps) => {
  const [view, setView] = useState<"active" | "deleted">(
    initialView === "deleted" ? "deleted" : "active",
  );
  const [filters, setFilters] = useState<OrderFilterValues>(
    initialStatus ? { ...EMPTY, status: initialStatus } : EMPTY,
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [sort, setSort] = useState<{
    sortBy: "createdAt" | "total" | "orderNumber" | "status";
    sortOrder: "asc" | "desc";
  }>({
    sortBy: "createdAt",
    sortOrder: "desc",
  });
  const debouncedSearch = useDebounce(filters.search, 400);
  const debouncedSku = useDebounce(filters.sku ?? "", 400);

  // ---- P7 bulk selection: explicit ids (<= BULK_MAX_ORDERS), cleared on any
  // filter/search change and after a completed action.
  const queryClient = useQueryClient();
  const { hasPermission } = usePermissions();
  const {
    canView,
    canBulk,
    canPrint,
    canRestore,
    canDelete,
    isLoading: accessLoading,
  } = useOrderAccess();
  const canSeeDeleted = canRestore || canDelete;
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  // The selected rows themselves (kept across pages) so the menu can hide actions no selected order could take.
  const [selectedRows, setSelectedRows] = useState<Record<string, OrderRow>>(
    {},
  );
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [editMode, setEditMode] = useState<"edit" | "platform" | null>(null);
  const [exporting, setExporting] = useState(false);
  const [printType, setPrintType] = useState<PrintDocumentType | null>(null);
  // 12CC: invoice export - the selected orders (ids) or every order matching the current filters
  const [invoiceExport, setInvoiceExport] = useState<{ selection: ExportSelection; format: ExportFormat } | null>(null);
  // 12CE: send invoices by email (selected orders, or every order matching the filters)
  const [invoiceSend, setInvoiceSend] = useState<ExportSelection | null>(null);
  // 12CD: All Orders PDF export (separate from invoices) - the selected orders (ids) or every order matching the current filters
  const [pdfExport, setPdfExport] = useState<PdfSelection | null>(null);
  const [deleteReason, setDeleteReason] = useState("");
  const clearSelection = () => {
    setSelectedIds([]);
    setSelectedRows({});
  };

  // Every filter, the page and the page size are sent to the server; the
  // browser never loads the whole dataset to filter it locally.
  const { data, isLoading, isFetching, isError, refetch } = useOrders(
    {
      page,
      limit: pageSize,
      search: debouncedSearch.trim() || undefined,
      status: statusLabel ? LABEL_TO_STATUS[statusLabel] : filters.status,
      paymentStatus: filters.paymentStatus,
      paymentMethod: filters.paymentMethod,
      source: filters.source,
      sourcePlatform: filters.sourcePlatform,
      platform: filters.platform,
      sku: debouncedSku.trim() || undefined,
      sortBy: sort.sortBy,
      sortOrder: sort.sortOrder,
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
    },
    { enabled: accessLoading || canView },
  );

  const payload = (data as any)?.data ?? data;
  const rawOrders: any[] = payload?.data ?? [];
  const meta = payload?.meta;

  const rows: OrderRow[] = useMemo(
    () =>
      rawOrders.map((o: any) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        createdAt: o.createdAt,
        customerName: o.customerName,
        customerPhone: o.customerPhone,
        itemsCount: o._count?.items ?? 0,
        subtotal: Number(o.subtotal),
        deliveryCharge: Number(o.deliveryCharge),
        total: Number(o.total),
        paymentStatus: o.paymentStatus,
        paymentMethod: o.payments?.[0]?.gateway ?? null,
        createdByAdmin: !!o.createdById && !o.importSource,
        importSource: o.importSource ?? null,
        externalOrderId: o.externalOrderId ?? null,
        sourcePlatform: o.sourcePlatform ?? null,
        sourceName: o.sourceName ?? null,
        sourceUrl: o.sourceUrl ?? null,
        creationChannel: o.creationChannel ?? null,
        deletedAt: o.deletedAt ?? null,
        status: o.status,
      })),
    [rawOrders],
  );

  const patch = (p: Partial<OrderFilterValues>) => {
    setFilters((f) => ({ ...f, ...p }));
    setPage(1);
    clearSelection();
  };

  const access = useOrderAccess();
  const n = selectedIds.length;
  const chosen = selectedIds.map((id) => selectedRows[id]).filter(Boolean);
  const menu = bulkMenuState(chosen, access, hasPermission);
  // 12CC: which invoice export formats this user is offered (the server derives and enforces the real set from every request)
  const invoiceFormats = allowedFormats("ORDERS", hasPermission);
  // 12CD: orders.view + orders.export (display only; the server enforces both, and orders.export_internal for internal columns)
  const canPdf = canExportOrdersPdf(hasPermission);
  const canSendInv = canSendInvoices("ORDERS", hasPermission);
  const canSelect = canBulk || canPrint || invoiceFormats.length > 0 || canPdf || canSendInv;
  const matchingTotal: number | undefined = typeof meta?.total === "number" ? meta.total : undefined;
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["orders"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    queryClient.invalidateQueries({ queryKey: ["inventory"] });
    queryClient.invalidateQueries({ queryKey: ["invoices"] });
  };

  // The list filters as the export endpoint understands them ("export everything I am looking at").
  const exportFilter = {
    search: debouncedSearch.trim() || undefined,
    status: statusLabel ? LABEL_TO_STATUS[statusLabel] : filters.status,
    paymentStatus: filters.paymentStatus,
    paymentMethod: filters.paymentMethod,
    source: filters.source,
    sourcePlatform: filters.sourcePlatform,
    platform: filters.platform,
    sku: debouncedSku.trim() || undefined,
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
  };

  const runExport = async (
    target: { ids: string[] } | { filter: typeof exportFilter },
  ) => {
    if (exporting) return;
    setExporting(true);
    try {
      const r = await exportOrdersCsv(target);
      notify.success(
        `Exported ${r.exported} order${r.exported === 1 ? "" : "s"}${r.skipped ? ` (${r.skipped} skipped: deleted or not found)` : ""}.`,
      );
    } catch (e) {
      notify.error(apiErrorMessage(e, "Could not export orders"));
    } finally {
      setExporting(false);
    }
  };

  const items: NonNullable<MenuProps["items"]> = [];
  if (menu.statusTargets.length) {
    items.push({
      key: "status",
      label: "Update status",
      children: menu.statusTargets.map((t) => ({
        key: `status:${t}`,
        label: BULK_STATUS_LABEL[t],
        danger: BULK_STATUS_DESTRUCTIVE.includes(t),
        onClick: () => setPending({ kind: "status", target: t }),
      })),
    });
  }
  if (menu.markPaid)
    items.push({
      key: "paid",
      label: "Mark as paid",
      onClick: () => setPending({ kind: "payment" }),
    });
  if (menu.edit)
    items.push({
      key: "edit",
      label: "Edit fields…",
      onClick: () => setEditMode("edit"),
    });
  if (menu.assignPlatform)
    items.push({
      key: "platform",
      label: "Assign platform…",
      onClick: () => setEditMode("platform"),
    });
  // 12C-A: print invoices / picking checklist / shipping labels for the selection (own permission, orders.print)
  if (canPrint && chosen.some((r) => !r.deletedAt)) {
    if (items.length) items.push({ type: "divider", key: "dp" });
    items.push({
      key: "print",
      label: "Print documents",
      // 12C-A-F3: the Invoices option additionally needs invoices.print (the server enforces it)
      children: printDocumentTypesFor(hasPermission("invoices.print")).map((t) => ({ key: `print:${t}`, label: PRINT_LABEL[t], onClick: () => setPrintType(t) })),
    });
  }
  if (invoiceFormats.length && chosen.some((r) => !r.deletedAt)) {
    if (items.length) items.push({ type: "divider", key: "dinv" });
    items.push({
      key: "export-invoices",
      label: "Export invoices (selected)",
      children: invoiceFormats.map((f) => ({
        key: `export-invoices:${f}`,
        label: FORMAT_LABEL[f],
        onClick: () => setInvoiceExport({ selection: { ids: selectedIds, allMatching: false, filterKey: null }, format: f }),
      })),
    });
  }
  if (canSendInv && chosen.some((r) => !r.deletedAt)) {
    if (items.length) items.push({ type: "divider", key: "dsend" });
    items.push({
      key: "send-invoices",
      label: "Send invoices by email (selected)…",
      onClick: () => setInvoiceSend({ ids: selectedIds, allMatching: false, filterKey: null }),
    });
  }
  if (canPdf && chosen.some((r) => !r.deletedAt)) {
    if (items.length) items.push({ type: "divider", key: "dpdf" });
    items.push({
      key: "export-pdf-selected",
      label: "Export PDF (selected)…",
      onClick: () => setPdfExport({ kind: "ids", ids: selectedIds }),
    });
  }
  if (menu.exportCsv) {
    items.push({ type: "divider", key: "d1" });
    items.push({
      key: "export-selected",
      label: "Export selected (CSV)",
      disabled: exporting,
      onClick: () => runExport({ ids: selectedIds }),
    });
    items.push({
      key: "export-filter",
      label: "Export all matching filters (CSV)",
      disabled: exporting,
      onClick: () => runExport({ filter: exportFilter }),
    });
  }
  if (menu.delete) {
    items.push({ type: "divider", key: "d2" });
    items.push({
      key: "delete",
      label: "Delete selected…",
      danger: true,
      onClick: () => {
        setDeleteReason("");
        setPending({ kind: "delete" });
      },
    });
  }

  // ---- the review modal for the pending action: preview = dry run, apply = the real call
  const reviewProps = (() => {
    if (!pending) return null;
    const many = `${n} order${n === 1 ? "" : "s"}`;
    const common =
      "Each order is checked against its CURRENT state and processed through the same logic as the single-order action; orders that cannot take it are skipped and listed.";
    switch (pending.kind) {
      case "status":
        return {
          title: `${BULK_STATUS_LABEL[pending.target]} — ${many}`,
          description: `${BULK_STATUS_NOTE[pending.target]} ${common} Orders that are finished (completed, cancelled, returned…) are never reopened in bulk.`,
          confirmLabel: BULK_STATUS_LABEL[pending.target],
          destructive: BULK_STATUS_DESTRUCTIVE.includes(pending.target),
          run: (dry: boolean) =>
            bulkOrderStatus(
              selectedIds,
              pending.target as BulkOrderTarget,
              dry,
            ),
        };
      case "payment":
        return {
          title: `Mark as paid — ${many}`,
          description: `Records the payment on each order exactly as the single-order payment update does. Cancelled orders and orders with partial or refunded payments are skipped. ${common}`,
          confirmLabel: "Mark as paid",
          destructive: false,
          run: (dry: boolean) => bulkOrderPayment(selectedIds, "PAID", dry),
        };
      case "delete":
        return {
          title: `Delete — ${many}`,
          description: `Deleted orders move to Deleted Orders with their items, payments and history, and can be restored. Website orders must be Cancelled; third-party orders must be Cancelled or Pending with no payment. Stock is not changed by deleting. ${common}`,
          confirmLabel: "Delete orders",
          destructive: true,
          run: (dry: boolean) =>
            bulkOrderDelete(selectedIds, cleanDeleteReason(deleteReason), dry),
        };
      case "edit":
        return {
          title: `${pending.title} — ${many}`,
          description: `Only the fields you filled in are changed, and an order that cannot take every one of them is skipped as a whole. ${common}`,
          confirmLabel: "Apply changes",
          destructive: false,
          run: (dry: boolean) =>
            bulkOrderEdit(selectedIds, pending.changes, dry),
        };
    }
  })();

  if (!accessLoading && !canView) {
    return (
      <div className="admin-card p-4 sm:p-6">
        <Alert
          type="warning"
          showIcon
          title="You don't have permission to view orders."
          description="Ask a Super Admin to grant the “orders.view” permission to your role."
        />
      </div>
    );
  }

  const viewSwitch = !statusLabel && canSeeDeleted && (
    <Segmented
      className="mb-3"
      value={view}
      onChange={(v) => {
        setView(v as "active" | "deleted");
        clearSelection();
      }}
      options={[
        { label: "Orders", value: "active" },
        { label: "Deleted orders", value: "deleted" },
      ]}
      aria-label="Order list view"
    />
  );

  if (view === "deleted" && canSeeDeleted) {
    return (
      <div>
        {viewSwitch && <div className="admin-card p-3 mb-3">{viewSwitch}</div>}
        <DeletedOrdersComp />
      </div>
    );
  }

  return (
    <div className="admin-card p-4 sm:p-6">
      {viewSwitch}
      <OrderFilters
        values={filters}
        onChange={patch}
        onReset={() => {
          setFilters(EMPTY);
          setPage(1);
        }}
        hideStatus={!!statusLabel}
      />
      {isError && (
        <div className="mb-4 rounded-lg border border-badge-discount/30 bg-badge-discount/10 px-3 py-2 text-sm text-badge-discount flex items-center justify-between">
          <span>Could not load orders.</span>
          <button className="underline" onClick={() => refetch()}>
            Retry
          </button>
        </div>
      )}
      {canPdf && view === "active" && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-border-subtle bg-surface-bg px-3 py-2" role="region" aria-label="Order PDF export">
          <p aria-live="polite" className="text-sm text-text-secondary">
            <span className="font-semibold text-text-primary">PDF report</span>
            {typeof matchingTotal === "number" ? ` · ${matchingTotal} order${matchingTotal === 1 ? "" : "s"} match the current filters` : ""}
          </p>
          <div className="flex-1" />
          <Button onClick={() => setPdfExport({ kind: "ids", ids: selectedIds })} disabled={n === 0}>
            Export PDF — {n} selected
          </Button>
          <Tooltip title="Exports EVERY order matching the current filters (all pages), not just the rows on screen.">
            <span>
              <Button
                type="primary"
                onClick={() => setPdfExport({ kind: "filter", filter: exportFilter, matchingTotal })}
                disabled={isFetching || isError || !matchingTotal}
              >
                Export PDF — all {typeof matchingTotal === "number" ? matchingTotal : ""} matching filters
              </Button>
            </span>
          </Tooltip>
        </div>
      )}
      {(invoiceFormats.length > 0 || canSendInv) && view === "active" && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-border-subtle bg-surface-bg px-3 py-2" role="region" aria-label="Invoice export">
          <p aria-live="polite" className="text-sm text-text-secondary">
            <span className="font-semibold text-text-primary">{n} selected</span>
            {typeof matchingTotal === "number" ? ` · ${matchingTotal} order${matchingTotal === 1 ? "" : "s"} match the current filters` : ""}
          </p>
          <div className="flex-1" />
          {canSendInv && (
            <Tooltip
              title={
                typeof matchingTotal === "number" && matchingTotal > EXPORT_MAX_INVOICES
                  ? `${matchingTotal} orders match; one send holds at most ${EXPORT_MAX_INVOICES}. Narrow the filters (dates, status, platform).`
                  : "Emails an invoice for EVERY order matching the current filters (missing invoices are generated first). Invoices already emailed to the same address are skipped."
              }
            >
              <span>
                <Button
                  onClick={() => setInvoiceSend({ ids: [], allMatching: true, filterKey: null })}
                  disabled={isFetching || isError || !matchingTotal || matchingTotal > EXPORT_MAX_INVOICES}
                >
                  Send invoices — all {typeof matchingTotal === "number" ? matchingTotal : ""} matching filters
                </Button>
              </span>
            </Tooltip>
          )}
          {invoiceFormats.length > 0 && (
          <Tooltip
            title={
              typeof matchingTotal === "number" && matchingTotal > EXPORT_MAX_INVOICES
                ? `${matchingTotal} orders match; one export holds at most ${EXPORT_MAX_INVOICES}. Narrow the filters (dates, status, platform).`
                : "Exports an invoice for EVERY order matching the current filters, not just this page."
            }
          >
            <span>
              <Button
                onClick={() => setInvoiceExport({ selection: { ids: [], allMatching: true, filterKey: null }, format: invoiceFormats[0] })}
                disabled={isFetching || isError || !matchingTotal || matchingTotal > EXPORT_MAX_INVOICES}
              >
                Export invoices — all {typeof matchingTotal === "number" ? matchingTotal : ""} matching filters
              </Button>
            </span>
          </Tooltip>
          )}
        </div>
      )}
      {canSelect && (
        <BulkActionBar
          noun="order"
          selectedCount={n}
          scopeText={describeScope({
            selected: n,
            pageRows: rows.length,
            filteredTotal: meta?.total,
            noun: "order",
          })}
          onClear={clearSelection}
          actions={items}
        />
      )}
      <OrderTable
        selectedRowKeys={selectedIds}
        // every row is selectable: which action a given order can take is decided per action (hidden in the menu when no
        // selected order qualifies; the review lists the rest as skipped with a reason)
        onSelectionChange={
          !canSelect
            ? undefined
            : (keys) => {
                const { keys: next, refused } = applySelection(
                  keys.map(String),
                  BULK_MAX_ORDERS,
                );
                if (refused) {
                  notify.warning(
                    `You can select at most ${BULK_MAX_ORDERS} orders for one bulk action.`,
                  );
                  return;
                }
                setSelectedIds(next);
                setSelectedRows((prev) => {
                  const onPage = new Map(rows.map((r) => [r.id, r]));
                  const out: Record<string, OrderRow> = {};
                  for (const k of next) {
                    const r = onPage.get(k) ?? prev[k];
                    if (r) out[k] = r;
                  }
                  return out;
                });
              }
        }
        data={rows}
        // Deleting the last row of a page > 1 would leave an empty page: step back one page. (The delete hook has
        // already invalidated ["orders"], so the list refetches on its own.)
        onOrderDeleted={() => {
          if (rows.length <= 1 && page > 1) setPage(page - 1);
        }}
        loading={isLoading || isFetching}
        total={meta?.total}
        page={page}
        pageSize={pageSize}
        sort={sort}
        onSortChange={(s) => {
          setSort(s);
          setPage(1);
        }}
        onPageChange={(p, size) => {
          setPage(size !== pageSize ? 1 : p);
          setPageSize(size);
        }}
      />

      {invoiceExport && (
        <InvoiceExportModal
          open
          source="ORDERS"
          selection={invoiceExport.selection}
          filter={exportFilter}
          matchingTotal={matchingTotal}
          pageIds={rows.map((r) => r.id)}
          initialFormat={invoiceExport.format}
          allowedFormats={invoiceFormats}
          onClose={(exported) => {
            setInvoiceExport(null);
            if (exported) refetch();
          }}
        />
      )}

      {invoiceSend && (
        <InvoiceSendModal
          open
          source="ORDERS"
          selection={invoiceSend}
          filter={exportFilter}
          matchingTotal={matchingTotal}
          onClose={(changed) => {
            setInvoiceSend(null);
            if (changed) refetch();
          }}
        />
      )}

      {pdfExport && (
        <OrderPdfExportModal
          open
          selection={pdfExport}
          sort={{ sortBy: sort.sortBy, sortOrder: sort.sortOrder }}
          onClose={() => setPdfExport(null)}
        />
      )}

      {printType && (
        // the selection is kept after printing so another document (e.g. the labels after the checklist) can be printed
        <PrintDocumentModal open documentType={printType} orderIds={selectedIds} onClose={() => setPrintType(null)} />
      )}

      {pending && reviewProps && (
        <BulkReviewModal
          open
          noun="order"
          title={reviewProps.title}
          description={reviewProps.description}
          confirmLabel={reviewProps.confirmLabel}
          destructive={reviewProps.destructive}
          extra={
            pending.kind === "delete" ? (
              <Input.TextArea
                rows={2}
                maxLength={DELETE_REASON_MAX}
                showCount
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                placeholder="Reason (optional, kept with each deleted order)"
                aria-label="Reason for deleting"
              />
            ) : undefined
          }
          preview={() => reviewProps.run(true)}
          apply={async () => {
            const r = await reviewProps.run(false);
            invalidate();
            return r;
          }}
          onClose={(applied) => {
            setPending(null);
            if (applied) {
              clearSelection();
              refetch();
            }
          }}
        />
      )}

      <BulkEditOrdersModal
        open={editMode !== null}
        mode={editMode ?? "edit"}
        count={n}
        canEditPricing={access.canEditPricing}
        onClose={() => setEditMode(null)}
        onContinue={(changes) => {
          const title =
            editMode === "platform" ? "Assign platform" : "Edit fields";
          setEditMode(null);
          setPending({ kind: "edit", changes, title });
        }}
      />
    </div>
  );
};

export default OrderComp;
