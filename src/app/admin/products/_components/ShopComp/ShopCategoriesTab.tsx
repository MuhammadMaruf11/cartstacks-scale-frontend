/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useMemo, useState } from "react";
import { Alert, Button, Skeleton, Tag, TreeSelect } from "antd";
import { useCategoryTree } from "@/hooks/useCategories";
import { ShopDetail, useSetShopCategories } from "@/hooks/useShopEcosystem";
import { usePermissions } from "@/hooks/usePermissions";

const toTreeData = (nodes: any[]): any[] =>
  (nodes ?? []).map((n) => ({
    value: n.id,
    title: n.name,
    children: toTreeData(n.children ?? []),
  }));

// Which categories this Shop carries. Linking a category ALSO makes all of its
// sub / child categories available in the shop (the hierarchy is preserved).
export default function ShopCategoriesTab({ shop }: { shop: ShopDetail }) {
  const { data: treeRes, isLoading } = useCategoryTree();
  const { mutate: save, isPending } = useSetShopCategories(shop.id);
  const { hasPermission } = usePermissions();
  const canEdit = hasPermission("stores.update");

  const linked = useMemo(() => (shop.categories ?? []).map((c) => c.id), [shop.categories]);
  const [selected, setSelected] = useState<string[]>(linked);
  useEffect(() => setSelected(linked), [linked.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  const raw = treeRes?.data ?? treeRes;
  const treeData = useMemo(() => toTreeData(Array.isArray(raw) ? raw : []), [raw]);
  const nameOf = useMemo(() => {
    const m = new Map<string, string>();
    const walk = (nodes: any[]) => nodes.forEach((n) => (m.set(n.value, n.title), walk(n.children)));
    walk(treeData);
    (shop.categories ?? []).forEach((c) => !m.has(c.id) && m.set(c.id, c.name));
    return m;
  }, [treeData, shop.categories]);

  const dirty = selected.slice().sort().join(",") !== linked.slice().sort().join(",");

  if (isLoading) return <Skeleton active />;

  return (
    <div className="space-y-4">
      <Alert
        type="info"
        showIcon
        title="Linking a category also covers all of its sub-categories in this shop."
        description="Products in this shop must use a category linked here (or one of its descendants). A category cannot be removed while products in this shop still use it."
      />
      <TreeSelect
        multiple
        treeCheckable
        treeCheckStrictly
        showSearch
        treeNodeFilterProp="title"
        treeDefaultExpandAll={false}
        className="w-full"
        placeholder="Select the categories this shop carries"
        treeData={treeData}
        value={selected.map((id) => ({ value: id, label: nameOf.get(id) ?? id }))}
        labelInValue
        disabled={!canEdit}
        onChange={(vals: any) => setSelected((vals as { value: string }[]).map((v) => v.value))}
        showCheckedStrategy={TreeSelect.SHOW_ALL}
      />
      <div className="flex flex-wrap gap-1.5">
        {selected.map((id) => (
          <Tag key={id}>{nameOf.get(id) ?? id}</Tag>
        ))}
        {selected.length === 0 && <span className="text-sm text-text-muted">No categories linked yet.</span>}
      </div>
      {canEdit && (
        <div className="flex gap-2">
          <Button type="primary" disabled={!dirty} loading={isPending} onClick={() => save(selected)}>
            Save categories
          </Button>
          <Button disabled={!dirty} onClick={() => setSelected(linked)}>
            Reset
          </Button>
        </div>
      )}
    </div>
  );
}
