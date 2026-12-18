/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Modal, Select } from "antd";
import { notify } from "@/lib/notify";
import { useProducts } from "@/hooks/useProducts";
import { useDebounce } from "@/hooks/useDebounce";
import ProductFilters, { ProductFilterValues } from "./ProductFilters";
import ProductTable from "./ProductTable";
import TableError from "@/app/admin/_components/ui/TableError";
import { usePermissions } from "@/hooks/usePermissions";
import { deriveProductImportAccess } from "@/lib/productImportAccess";
import ProductExportModal from "./ProductExportModal";
import { useCategories } from "@/hooks/useCategories";
import { useProductAnalyticsSummary } from "@/hooks/useProductAnalytics";
import { analyticsAllowed, pageProductIds, ANALYTICS_RANGE_LABEL } from "@/lib/productAnalytics";
import BulkActionBar from "@/components/admin/bulk/BulkActionBar";
import BulkReviewModal from "@/components/admin/bulk/BulkReviewModal";
import { applySelection, BULK_MAX_PRODUCTS, describeScope } from "@/lib/bulkSelection";
import { bulkProductCategory, bulkProductDelete, bulkProductFlags, type ProductFlagChange } from "@/services/bulkService";

type PendingBulk =
  | { kind: "flags"; flags: ProductFlagChange; title: string; description: string; confirmLabel: string }
  | { kind: "delete"; title: string; description: string; confirmLabel: string }
  | { kind: "category"; categoryId: string; title: string; description: string; confirmLabel: string };

const ProductListContainer = () => {
  const [searchText, setSearchText] = useState("");
  const [filters, setFilters] = useState<ProductFilterValues>({});
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const debouncedSearchText = useDebounce(searchText, 300);

  // ---- P7 bulk selection --------------------------------------------------
  // Explicit ids only (never "everything matching the filters"), capped at
  // BULK_MAX_PRODUCTS. Cleared whenever the search/filters change so a stale
  // selection can never be applied to a different result set.
  const queryClient = useQueryClient();
  const { hasPermission } = usePermissions();
  const canManageFlags = hasPermission("products.manage_flags");
  const canPublish = hasPermission("products.publish");
  const canUpdate = hasPermission("products.update");
  const canDelete = hasPermission("products.delete");
  const { canExport } = deriveProductImportAccess(hasPermission);
  const [exportOpen, setExportOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pending, setPending] = useState<PendingBulk | null>(null);
  const [pickOpen, setPickOpen] = useState(false);
  const [pickCategory, setPickCategory] = useState<string | undefined>();
  const { data: categoryData } = useCategories();
  const categories: { id: string; name: string }[] =
    categoryData?.data?.data ?? categoryData?.data ?? [];
  const clearSelection = () => setSelectedIds([]);

  // Backend pagination, search and filter params are all sent server-side —
  // every filter here is a real ProductsService.findAll query param (see
  // ProductFilters.tsx) — the whole product table is never fetched to
  // filter/sort it in the browser (see emergency audit, Part 24-26).
  const { data, isLoading, error, refetch } = useProducts({
    search: debouncedSearchText,
    page,
    limit,
    ...filters,
  });

  const response = data?.data;
  const productsList = response?.products || response?.data || [];
  const meta = response?.meta;

  // MINI PHASE 14B - analytics for exactly the rows on screen, one batched request, only with product_analytics.view.
  // Search / filters / sorting / pagination all change `productsList`, hence the ids, hence the query key: counts can never
  // belong to a previous result set. Hooks stay above the early error return below.
  const canViewAnalytics = analyticsAllowed(hasPermission);
  const visibleIds = pageProductIds(productsList);
  const analyticsQuery = useProductAnalyticsSummary(visibleIds, canViewAnalytics && !isLoading);
  const analytics = canViewAnalytics
    ? {
        status: (analyticsQuery.isError ? "error" : analyticsQuery.data ? "ready" : "loading") as "error" | "ready" | "loading",
        byProduct: analyticsQuery.data ?? {},
      }
    : undefined;


  if (error) return <TableError onRetry={() => refetch()} />;

  const n = selectedIds.length;
  const flagItem = (
    key: string,
    label: string,
    disabled: boolean,
    flags: ProductFlagChange,
    what: string,
  ) => ({
    key,
    label,
    disabled,
    title: disabled ? "You do not have permission for this action" : undefined,
    onClick: () =>
      setPending({
        kind: "flags",
        flags,
        title: label,
        description: `${what} Applies to the ${n} selected product${n === 1 ? "" : "s"} only (not every product matching the filters). Variants, prices and stock are not touched.`,
        confirmLabel: label,
      }),
  });

  const finishBulk = (applied: boolean) => {
    setPending(null);
    if (applied) {
      clearSelection(); // stale ids must never be reused after a completed action
      refetch();
    }
  };

  return (
    <div>
      <div className="admin-page-header">

        <div className="min-w-0 flex-1">
<h1 className="admin-page-title">Product List</h1>
        <div className="admin-page-desc text-sm text-text-secondary/80">
          Showing {productsList.length} of {meta?.total ?? 0} products
        </div>
</div>
        {canExport && (
          <button type="button" className="admin-btn" onClick={() => setExportOpen(true)}>
            Export CSV
          </button>
        )}
      </div>
      {canExport && (
        <ProductExportModal
          open={exportOpen}
          onClose={() => setExportOpen(false)}
          selectedIds={selectedIds}
          search={debouncedSearchText}
          filters={filters as Record<string, unknown>}
          filteredTotal={meta?.total}
        />
      )}
      <div className="admin-card">
        <ProductFilters
          searchText={searchText}
          onSearchChange={(val) => {
            setSearchText(val);
            setPage(1);
            clearSelection();
          }}
          filters={filters}
          onFiltersChange={(next) => {
            setFilters(next);
            setPage(1);
            clearSelection();
          }}
        />

        <BulkActionBar
          noun="product"
          selectedCount={selectedIds.length}
          scopeText={describeScope({
            selected: selectedIds.length,
            pageRows: productsList.length,
            filteredTotal: meta?.total,
            noun: "product",
          })}
          onClear={clearSelection}
          actions={[
            flagItem("activate", "Activate", !canManageFlags, { isActive: true }, "Make the selected products active (sellable)."),
            flagItem("deactivate", "Deactivate", !canManageFlags, { isActive: false }, "Deactivate the selected products. They stop being sold on the storefront; nothing is deleted."),
            flagItem("publish", "Publish", !canPublish, { isPublished: true }, "Publish the selected products (move out of Draft)."),
            flagItem("unpublish", "Unpublish (set to Draft)", !canPublish, { isPublished: false }, "Set the selected products back to Draft. They stop appearing on the storefront; nothing is deleted."),
            flagItem("feature", "Mark Featured", !canManageFlags, { isFeatured: true }, "Mark the selected products as Featured."),
            flagItem("unfeature", "Remove Featured", !canManageFlags, { isFeatured: false }, "Remove the Featured flag from the selected products."),
            { type: "divider" },
            {
              key: "category",
              label: "Move to category…",
              disabled: !canUpdate,
              onClick: () => setPickOpen(true),
            },
            { type: "divider" },
            {
              key: "delete",
              label: "Delete permanently…",
              danger: true,
              disabled: !canDelete,
              title: !canDelete ? "You do not have permission for this action" : undefined,
              onClick: () =>
                setPending({
                  kind: "delete",
                  title: "Delete products",
                  description: `Permanently delete the ${n} selected product${n === 1 ? "" : "s"}. This cannot be undone. Products with order or purchase history are skipped and stay as they are (deactivate those instead).`,
                  confirmLabel: "Delete",
                }),
            },
          ]}
        />

        {canViewAnalytics && analyticsQuery.isError && (
          <div role="alert" className="mb-2 flex flex-wrap items-center gap-2 rounded-lg border border-border-subtle bg-surface-muted px-3 py-2 text-xs text-text-secondary">
            <span>Product analytics could not be loaded. The product list is not affected.</span>
            <button type="button" className="admin-btn" onClick={() => analyticsQuery.refetch()}>
              Retry
            </button>
          </div>
        )}
        {canViewAnalytics && !analyticsQuery.isError && productsList.length > 0 && (
          <div className="mb-2 text-xs text-text-secondary/80">Analytics: {ANALYTICS_RANGE_LABEL.toLowerCase()}. Hover a metric for details.</div>
        )}

        <ProductTable
          analytics={analytics}
          selectedRowKeys={selectedIds}
          onSelectionChange={(keys) => {
            const { keys: next, refused } = applySelection(keys.map(String), BULK_MAX_PRODUCTS);
            if (refused) {
              notify.warning(`You can select at most ${BULK_MAX_PRODUCTS} products for one bulk action.`);
              return;
            }
            setSelectedIds(next);
          }}
          dataSource={productsList}
          isLoading={isLoading}
          pagination={{
            current: meta?.page ?? page,
            pageSize: meta?.limit ?? limit,
            total: meta?.total ?? 0,
            onChange: (newPage: number, newPageSize: number) => {
              setPage(newPage);

              if (newPageSize !== limit) {
                setLimit(newPageSize);
                setPage(1);
              }
            },
          }}
        />
      </div>

      <Modal
        open={pickOpen}
        title="Move to category"
        okText="Review changes"
        okButtonProps={{ disabled: !pickCategory }}
        onCancel={() => setPickOpen(false)}
        onOk={() => {
          const cat = categories.find((c) => c.id === pickCategory);
          if (!cat) return;
          setPickOpen(false);
          setPending({
            kind: "category",
            categoryId: cat.id,
            title: `Move to “${cat.name}”`,
            description: `Assign the ${n} selected product${n === 1 ? "" : "s"} to “${cat.name}”. Products whose shop or brand does not fit that category are skipped and listed. Variants, prices and stock are not touched.`,
            confirmLabel: "Move products",
          });
        }}
      >
        <label htmlFor="bulk-category" className="mb-2 block text-sm">Category for the {n} selected product{n === 1 ? "" : "s"}</label>
        <Select
          id="bulk-category"
          className="w-full"
          showSearch
          optionFilterProp="label"
          placeholder="Choose a category"
          value={pickCategory}
          onChange={setPickCategory}
          options={categories.map((c) => ({ value: c.id, label: c.name }))}
        />
      </Modal>

      {pending && (
        <BulkReviewModal
          open
          noun="product"
          title={pending.title}
          description={pending.description}
          confirmLabel={pending.confirmLabel}
          destructive={pending.kind === "delete"}
          doneVerb={pending.kind === "delete" ? "deleted" : undefined}
          previewVerb={pending.kind === "delete" ? "will be deleted" : undefined}
          preview={() =>
            pending.kind === "flags"
              ? bulkProductFlags(selectedIds, pending.flags, true)
              : pending.kind === "delete"
                ? bulkProductDelete(selectedIds, true)
                : bulkProductCategory(selectedIds, pending.categoryId, true)
          }
          apply={async () => {
            const r =
              pending.kind === "flags"
                ? await bulkProductFlags(selectedIds, pending.flags, false)
                : pending.kind === "delete"
                  ? await bulkProductDelete(selectedIds, false)
                  : await bulkProductCategory(selectedIds, pending.categoryId, false);
            // refresh every product view (lists, details) + dashboard counts
            queryClient.invalidateQueries({ queryKey: ["products"] });
            queryClient.invalidateQueries({ queryKey: ["dashboard"] });
            return r;
          }}
          onClose={finishBulk}
        />
      )}
    </div>
  );
};

export default ProductListContainer;
