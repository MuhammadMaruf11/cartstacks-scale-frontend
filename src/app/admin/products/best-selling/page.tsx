/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useMemo, useState } from "react";
import { Table, Button, Checkbox, Modal, Tag, Image as AntImage } from "antd";
import toast from "react-hot-toast";
import { notify } from "@/lib/notify";
import { BiSave } from "react-icons/bi";
import {
  useBestSellingSuggestions,
} from "@/hooks/useProducts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchAdminProducts, updateProductFlags, type PickerProduct } from "@/services/productService";
import ProductPickerField from "@/components/admin/ProductPickerField";
import { usePermissions } from "@/hooks/usePermissions";

export default function BestSellingPage() {
  const { data: suggestions, isLoading: loadingSuggestions } =
    useBestSellingSuggestions(50);
  const { data: currentData } = useQuery({
    queryKey: ["products", "current-best-selling"],
    queryFn: () => fetchAdminProducts({ isBestSelling: true, limit: 100 }),
  });

  // Bulk save: calls the service directly (not the per-product mutation hook, which toasts for
  // every product) so the admin gets ONE summary toast, then refreshes the product queries once.
  const queryClient = useQueryClient();
  const updateFlags = ({ id, flags }: { id: string; flags: { isBestSelling: boolean } }) =>
    updateProductFlags(id, flags);
  const { hasPermission } = usePermissions();
  const canManage = hasPermission("products.manage_best_selling");

  const [addOpen, setAddOpen] = useState(false);
  const [toAdd, setToAdd] = useState<string[]>([]);
  const [toAddProducts, setToAddProducts] = useState<PickerProduct[]>([]);

  const [selection, setSelection] = useState<Record<string, boolean>>({});
  const [rows, setRows] = useState<Record<string, any>>({});
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const nextRows: Record<string, any> = {};
    const nextSelection: Record<string, boolean> = {};

    // suggestions যদি সরাসরি অ্যারে হয়
    const suggestionsArray = Array.isArray(suggestions)
      ? suggestions
      : ((suggestions as any)?.data ?? []);

    for (const p of suggestionsArray) {
      nextRows[p.id] = p;
      nextSelection[p.id] = true;
    }

    // currentData-এর নেস্টেড স্ট্রাকচার হ্যান্ডেল করা (currentData?.data?.data)
    const currentProducts = Array.isArray(currentData)
      ? currentData
      : ((currentData as any)?.data?.data ?? (currentData as any)?.data ?? []);

    for (const p of currentProducts) {
      nextRows[p.id] = { ...nextRows[p.id], ...p };
      nextSelection[p.id] = true;
    }

    setRows(nextRows);
    setSelection(nextSelection);
  }, [suggestions, currentData]);

  function addManual() {
    setRows((prev) => {
      const next = { ...prev };
      toAddProducts.forEach((p) => {
        next[p.id] = { ...p, ...next[p.id] };
      });
      return next;
    });
    setSelection((prev) => {
      const next = { ...prev };
      toAdd.forEach((id) => (next[id] = true));
      return next;
    });
    toast.success(`${toAdd.length} product${toAdd.length === 1 ? "" : "s"} added to the list. Click “Save Selections” to apply.`);
    setToAdd([]);
    setToAddProducts([]);
    setAddOpen(false);
  }

  async function handleSave() {
    setIsSaving(true);
    try {
      const entries = Object.entries(selection);
      const toApply = entries.filter(([id, selected]) => {
        const current = rows[id]?.isBestSelling ?? false;
        return current !== selected;
      });
      if (toApply.length === 0) {
        notify.info("Nothing changed.");
        return;
      }
      const results = await Promise.allSettled(
        toApply.map(([id, selected]) =>
          updateFlags({ id, flags: { isBestSelling: selected } }),
        ),
      );
      const failed = results.filter((r) => r.status === "rejected").length;
      queryClient.invalidateQueries({ queryKey: ["products"] });
      if (failed === 0) {
        setRows((prev) => {
          const next = { ...prev };
          toApply.forEach(([id, selected]) => {
            if (next[id]) next[id] = { ...next[id], isBestSelling: selected };
          });
          return next;
        });
        toast.success(`Best-selling updated for ${toApply.length} product${toApply.length === 1 ? "" : "s"}`);
      } else {
        toast.error(`${failed} of ${toApply.length} updates failed. The others were saved; try saving again.`);
      }
    } finally {
      setIsSaving(false);
    }
  }

  const dataSource = useMemo(() => Object.values(rows), [rows]);

  const columns = [
    {
      title: "Selected",
      key: "selected",
      width: 90,
      render: (_: any, r: any) => (
        <Checkbox
          checked={!!selection[r.id]}
          disabled={!canManage}
          onChange={(e) =>
            setSelection((prev) => ({ ...prev, [r.id]: e.target.checked }))
          }
        />
      ),
    },
    {
      title: "Product",
      key: "name",
      render: (_: any, r: any) => (
        <div className="flex items-center gap-2">
          {r.thumbnail && (
            <AntImage
              src={r.thumbnail}
              width={32}
              height={32}
              className="rounded object-cover"
            />
          )}
          <span>{r.name}</span>
        </div>
      ),
    },
    {
      title: "Units Sold",
      dataIndex: "unitsSold",
      key: "unitsSold",
      render: (v: number | undefined) =>
        v !== undefined ? v : <span className="text-text-muted">—</span>,
    },
    {
      title: "Status",
      key: "status",
      render: (_: any, r: any) => (
        <Tag color={r.isActive ? "green" : "default"}>
          {r.isActive ? "Active" : "Inactive"}
        </Tag>
      ),
    },
  ];

  return (
    <div>
      <div className="admin-page-header">
        <div className="min-w-0 flex-1">
          <h1 className="admin-page-title">
            Best Selling Management
          </h1>
          <p className="admin-page-desc">
            Suggested from actual sales data (delivered/valid orders only —
            cancelled, returned, refunded, and failed deliveries are excluded).
            Review, adjust, and save.
          </p>
        </div>
        {canManage && (
          <Button
            type="primary"
            icon={<BiSave />}
            loading={isSaving}
            onClick={handleSave}
          >
            Save Selections
          </Button>
        )}
      </div>

      <div className="admin-card space-y-4">
      {canManage && (
        <div>
          <Button onClick={() => setAddOpen(true)}>Find and add products from the whole catalog</Button>
        </div>
      )}
      <Modal
        open={addOpen}
        title="Add products to Best Selling"
        width={820}
        okText={`Add ${toAdd.length || ""} selected`}
        okButtonProps={{ disabled: toAdd.length === 0 }}
        onOk={addManual}
        onCancel={() => {
          setAddOpen(false);
          setToAdd([]);
        }}
        destroyOnHidden
      >
        <ProductPickerField
          value={toAdd}
          onChange={(ids, prods) => {
            setToAdd(ids);
            setToAddProducts(prods);
          }}
        />
      </Modal>

      <Table
        rowKey="id"
        columns={columns}
        dataSource={dataSource}
        loading={loadingSuggestions}
        pagination={{ pageSize: 20 }}
      />
      </div>
    </div>
  );
}
