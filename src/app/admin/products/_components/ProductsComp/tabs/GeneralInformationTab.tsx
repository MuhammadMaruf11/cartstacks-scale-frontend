/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFormContext, Controller, useWatch } from "react-hook-form";
import { Input, Select, Switch, InputNumber, Button, Form, TreeSelect } from "antd";
import { ProductEntityType, ProductFormValues } from "../types";
import RichTextEditor from "@/app/admin/_components/common/RichTextEditor";
import { useCategoryAdminTree } from "@/hooks/useCategories";
import { asTree, pathNames, toTreeSelectData } from "@/lib/categoryTree";
import { useSizeCharts } from "@/hooks/useSizeChart";
import RemoteEntitySelect from "@/components/admin/RemoteEntitySelect";
import { apiErrorMessage } from "@/lib/apiError";
import { useShopCatalogOptions } from "@/hooks/useShopEcosystem";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import {
  BrandQuickAddModal,
  CategoryEntityModal,
  ShopQuickAddModal,
  SizeChartModal,
} from "../ProductModals";
import { usePermissions } from "@/hooks/usePermissions";
import Image from "next/image";
import { useAutoSlug } from "@/hooks/useAutoSlug";

export default function GeneralInformationTab() {
  const { control, setValue, watch, getValues } = useFormContext<ProductFormValues>();

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalType, setModalType] = useState<ProductEntityType>("category");
  // Brand / Shop quick-add (separate state: they don't use the category modal)
  const [brandModalOpen, setBrandModalOpen] = useState(false);
  const [shopModalOpen, setShopModalOpen] = useState(false);
  // Items created through quick-add. Kept locally so the new option is
  // selectable/labelled immediately — before the list refetch lands, and even
  // when the (capped) list response doesn't include it.
  const [addedBrands, setAddedBrands] = useState<{ label: string; value: string }[]>([]);
  const [addedStores, setAddedStores] = useState<{ label: string; value: string }[]>([]);
  const { hasPermission } = usePermissions();
  const canAddBrand = hasPermission("brands.create");
  const canAddShop = hasPermission("stores.create");

  // Track form values reactively
  const hasWarranty = useWatch({ control, name: "hasWarranty" });
  const categoryId = useWatch({ control, name: "categoryId" });
  const brandId = useWatch({ control, name: "brandId" });
  const selectedStoreIds = ((useWatch({ control, name: "storeIds" }) ?? []) as string[]).filter(Boolean);
  const queryClient = useQueryClient();
  // ids of just-quick-added brands/categories whose shop link is in flight —
  // the cleanup effect must not treat them as invalid meanwhile.
  const pendingLinks = useRef<Set<string>>(new Set());

  // SHOP ECOSYSTEM — when the product is assigned to shop(s), only the
  // categories/brands carried by ALL of them are valid. The backend enforces
  // the same rule on save; this just keeps the form consistent.
  const { data: catalogOptions } = useShopCatalogOptions(selectedStoreIds);
  const shopScoped = selectedStoreIds.length > 0;
  const allowedBrands = new Set(catalogOptions?.brandIds ?? []);

  // Fetch options for Select fields dynamically
  // UNLIMITED CATEGORY TREE (Prompt 3.3): ONE category field. The tree comes
  // from the admin tree endpoint, so a category at ANY depth can be chosen.
  // With shops selected, only branches that lead to a category valid for ALL
  // of them are shown, and only the valid nodes are selectable.
  const { data: categoryTreeRes } = useCategoryAdminTree();
  const categoryTree = useMemo(() => asTree(categoryTreeRes), [categoryTreeRes]);
  const categoryTreeData = useMemo(
    () =>
      toTreeSelectData(
        categoryTree,
        shopScoped && catalogOptions
          ? {
              visible: new Set(catalogOptions.pathCategoryIds),
              selectable: new Set(catalogOptions.categoryIds),
            }
          : {},
      ),
    [categoryTree, shopScoped, catalogOptions],
  );
  const { data: sizeChartsData } = useSizeCharts({ limit: 100 });

  const rawSizeCharts =
    sizeChartsData?.data?.data || sizeChartsData?.data || [];
  const sizeChartOptions = (
    Array.isArray(rawSizeCharts) ? rawSizeCharts : []
  ).map((item: any) => ({
    label: (
      <div className="flex items-center gap-2 py-1">
        <Image
          width={28}
          height={28}
          src={item.image || "/images/size-chart.jpg"}
          alt={item.title || "size chart"}
          className="w-7 h-7 object-cover rounded border border-border-subtle"
        />
        <span className="font-medium text-text-secondary">{item.title}</span>
      </div>
    ),
    value: item.id,
    key: item.id,
    searchLabel: item.title,
  }));

  // List endpoints answer { success, data: { data: [...], meta } } — unwrap
  // both envelope levels (the previous single-level read produced an object,
  // so these selectors came out empty).
  // Brand / Shop pickers are server-searched (RemoteEntitySelect) — no fixed
  // page-size cap. Just-quick-added brands stay offered while their shop link
  // is in flight, but are dropped once the selected shop(s) don't carry them.
  const extraBrandOptions = addedBrands.filter(
    (o) => !shopScoped || !catalogOptions || allowedBrands.has(o.value) || o.value === brandId,
  );

  // Changing/removing a shop must not leave an invalid category or brand
  // behind: clear whatever the selected shop(s) don't carry (and say so).
  useEffect(() => {
    if (!shopScoped || !catalogOptions) return;
    const cleared: string[] = [];
    if (
      categoryId &&
      !catalogOptions.categoryIds.includes(categoryId) &&
      !pendingLinks.current.has(categoryId)
    ) {
      setValue("categoryId", "" as any, { shouldDirty: true });
      cleared.push("category");
    }
    if (brandId && !allowedBrands.has(brandId) && !pendingLinks.current.has(brandId)) {
      setValue("brandId", "" as any, { shouldDirty: true });
      cleared.push("brand");
    }
    if (cleared.length) {
      toast(`The ${cleared.join(" and ")} was cleared because the selected shop(s) don't carry it.`, { icon: "ℹ️" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalogOptions, categoryId, brandId]);

  // Quick-added brands/categories are linked to the currently selected shops
  // (when the admin may edit shops) so they stay selectable instead of being
  // filtered out immediately.
  const linkToSelectedShops = async (kind: "brand" | "category", id: string) => {
    if (selectedStoreIds.length === 0 || !hasPermission("stores.update")) return;
    pendingLinks.current.add(id);
    try {
      await clientApi.put(
        kind === "brand" ? endpoints.brands.stores(id) : endpoints.categories.stores(id),
        { storeIds: selectedStoreIds },
      );
      await queryClient.invalidateQueries({ queryKey: ["shop-catalog-options"] });
      queryClient.invalidateQueries({ queryKey: ["entity-select"] }); // scoped brand/shop pickers
    } catch {
      toast.error("Created, but it could not be linked to the selected shop(s).");
    } finally {
      pendingLinks.current.delete(id);
    }
  };

  // Shop quick-add. The new shop carries no categories/brands yet, so merely
  // selecting it would make the cleanup effect wipe the product's current
  // category and brand (unsaved form data). Link them to the new shop FIRST
  // (needs stores.update, enforced by the API), then select it.
  const handleShopCreated = async (item: { id: string; name: string }) => {
    setAddedStores((cur) => [...cur, { label: item.name, value: item.id }]);
    const selectShop = () => {
      const current = (getValues("storeIds") ?? []) as string[];
      setValue("storeIds", Array.from(new Set([...current, item.id])), {
        shouldDirty: true,
        shouldValidate: true,
      });
    };
    const cat = getValues("categoryId") as string | undefined;
    const brand = getValues("brandId") as string | undefined;
    if (!cat && !brand) return selectShop(); // nothing that could be invalidated

    if (!hasPermission("stores.update")) {
      toast(
        "Shop created, but not selected: it doesn't carry this product's category/brand yet and you can't edit shops. Ask a shop admin to link them.",
        { icon: "ℹ️", duration: 7000 },
      );
      return;
    }
    const toastId = toast.loading("Linking this product's category and brand to the new shop…");
    try {
      if (cat) await clientApi.put(endpoints.stores.categories(item.id), { categoryIds: [cat] });
      if (brand) await clientApi.put(endpoints.stores.brands(item.id), { brandIds: [brand] });
      await queryClient.invalidateQueries({ queryKey: ["shop-catalog-options"] });
      queryClient.invalidateQueries({ queryKey: ["entity-select"] }); // scoped brand/shop pickers
      selectShop();
      toast.success("Shop created and linked to this product's category and brand.", { id: toastId });
    } catch (e) {
      toast.error(
        `${apiErrorMessage(e, "Linking failed")} — the shop was created but not selected, so your category and brand are unchanged.`,
        { id: toastId },
      );
    }
  };

  const openModal = (type: ProductEntityType) => {
    setModalType(type);
    setModalOpen(true);
  };

  const handleEntityCreated = (newItem: { id: string; name: string }) => {
    if (modalType === "category") {
      setValue("categoryId", newItem.id, { shouldDirty: true, shouldValidate: true });
      linkToSelectedShops("category", newItem.id);
    }
    if (modalType === "sizeChart") setValue("sizeChartId", newItem.id);
  };

  const { handleNameChange } = useAutoSlug({ watch, setValue });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-2">
        {/* Product Name */}
        <Controller
          name="name"
          control={control}
          render={({ field, fieldState: { error } }) => (
            <Form.Item
              layout="vertical"
              label="Product Name"
              validateStatus={error ? "error" : ""}
              help={error?.message}
              required
              className="mb-0"
            >
              <Input
                {...field}
                size="large"
                placeholder="e.g. MacBook Pro M4"
                onChange={(e) => handleNameChange(e, field.onChange)}
              />
            </Form.Item>
          )}
        />

        {/* Slug */}
        <Controller
          name="slug"
          control={control}
          render={({ field, fieldState: { error } }) => (
            <Form.Item
              layout="vertical"
              label="Slug"
              validateStatus={error ? "error" : ""}
              help={error?.message}
              required
              className="mb-0"
            >
              <Input
                {...field}
                size="large"
                placeholder="e.g. macbook-pro-m4"
              />
            </Form.Item>
          )}
        />

        {/* SKU */}
        <Controller
          name="sku"
          control={control}
          render={({ field, fieldState: { error } }) => (
            <Form.Item
              layout="vertical"
              label="SKU"
              validateStatus={error ? "error" : ""}
              help={error?.message}
              className="mb-0"
            >
              <Input {...field} size="large" placeholder="MBP-M4-2026" />
            </Form.Item>
          )}
        />

        {/* Category — ONE field; the tree has no fixed depth */}
        <Controller
          name="categoryId"
          control={control}
          render={({ field, fieldState: { error } }) => {
            const path = field.value ? pathNames(categoryTree, field.value) : [];
            return (
              <Form.Item
                layout="vertical"
                label={
                  <div className="flex justify-between items-center w-full">
                    <span>Category</span>
                    <Button
                      type="link"
                      size="small"
                      className="p-0 h-auto"
                      onClick={() => openModal("category")}
                    >
                      + Add Category
                    </Button>
                  </div>
                }
                validateStatus={error ? "error" : ""}
                help={error?.message ?? (path.length > 1 ? path.join(" › ") : undefined)}
                className="mb-0"
              >
                <TreeSelect
                  className="w-full"
                  size="large"
                  showSearch
                  allowClear
                  treeNodeFilterProp="title"
                  placeholder="Select a category (any level)"
                  value={field.value || undefined}
                  onChange={(value) => field.onChange(value ?? "")}
                  treeData={categoryTreeData}
                  styles={{ popup: { root: { maxHeight: 360, overflow: "auto" } } }}
                />
              </Form.Item>
            );
          }}
        />

        {/* Size Chart */}
        <Controller
          name="sizeChartId"
          control={control}
          render={({ field, fieldState: { error } }) => (
            <Form.Item
              layout="vertical"
              label={
                <div className="flex justify-between items-center w-full">
                  <span>Size Chart</span>
                  <Button
                    type="link"
                    size="small"
                    className="p-0 h-auto"
                    onClick={() => openModal("sizeChart")}
                  >
                    + Add Size Chart
                  </Button>
                </div>
              }
              validateStatus={error ? "error" : ""}
              help={error?.message}
              className="mb-0"
            >
              <Select
                {...field}
                className="w-full"
                size="large"
                placeholder="Select size chart"
                allowClear
                showSearch
                optionFilterProp="searchLabel"
                value={field.value || undefined}
                options={sizeChartOptions}
              />
            </Form.Item>
          )}
        />

        {/* Brand */}
        <Controller
          name="brandId"
          control={control}
          render={({ field, fieldState: { error } }) => (
            <Form.Item
              layout="vertical"
              label={
                <div className="flex justify-between items-center w-full">
                  <span>Brand</span>
                  {canAddBrand && (
                    <Button
                      type="link"
                      size="small"
                      className="p-0 h-auto"
                      onClick={() => setBrandModalOpen(true)}
                    >
                      + Add Brand
                    </Button>
                  )}
                </div>
              }
              validateStatus={error ? "error" : ""}
              help={error?.message}
              className="mb-0"
            >
              <RemoteEntitySelect
                kind="brand"
                aria-label="Brand"
                placeholder="Search and select a brand"
                activeOnly
                storeIds={shopScoped ? selectedStoreIds : undefined}
                extraOptions={extraBrandOptions}
                value={field.value || undefined}
                onChange={(v: string | undefined) => field.onChange(v ?? "")}
              />
            </Form.Item>
          )}
        />

        {/* Shops */}
        <Controller
          name="storeIds"
          control={control}
          render={({ field, fieldState: { error } }) => (
            <Form.Item
              layout="vertical"
              label={
                <div className="flex justify-between items-center w-full">
                  <span>Shops</span>
                  {canAddShop && (
                    <Button
                      type="link"
                      size="small"
                      className="p-0 h-auto"
                      onClick={() => setShopModalOpen(true)}
                    >
                      + Add Shop
                    </Button>
                  )}
                </div>
              }
              validateStatus={error ? "error" : ""}
              help={error?.message}
              className="mb-0"
            >
              <RemoteEntitySelect
                kind="store"
                multiple
                aria-label="Shops"
                placeholder="Search and select shop(s)"
                extraOptions={addedStores}
                value={field.value || []}
                onChange={(value: string[]) => field.onChange(value ?? [])}
              />
            </Form.Item>
          )}
        />

        {/* Has Warranty Switch */}
        <Form.Item layout="vertical" label="Has Warranty?" className="mb-0">
          <div className="h-13.5 px-4 bg-surface-bg rounded-lg border border-border-subtle flex items-center justify-between w-full">
            <span className="text-sm text-text-secondary/80 font-medium">
              Enable Warranty
            </span>
            <Controller
              name="hasWarranty"
              control={control}
              render={({ field }) => (
                <Switch
                  checked={!!field.value}
                  onChange={(checked) => field.onChange(checked)}
                />
              )}
            />
          </div>
        </Form.Item>

        {/* Warranty Duration Input */}
        {Boolean(hasWarranty) && (
          <Controller
            name="warrantyMonths"
            control={control}
            render={({ field, fieldState: { error } }) => (
              <Form.Item
                layout="vertical"
                label="Warranty Duration (Months)"
                validateStatus={error ? "error" : ""}
                help={error?.message}
                className="mb-0"
              >
                <InputNumber
                  value={field.value}
                  onChange={(value) => field.onChange(value)}
                  min={1}
                  placeholder="12"
                  className="w-full h-13.5"
                  size="large"
                />
              </Form.Item>
            )}
          />
        )}
      </div>

      {/* Descriptions */}
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-text-secondary mb-1">
            Short Description
          </label>
          <Controller
            name="shortDescription"
            control={control}
            render={({ field }) => (
              <RichTextEditor
                value={field.value}
                onChange={field.onChange}
                height={200}
                placeholder="Brief summary of the product..."
              />
            )}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-text-secondary mb-1">
            Long Description
          </label>
          <Controller
            name="longDescription"
            control={control}
            render={({ field }) => (
              <RichTextEditor
                value={field.value}
                onChange={field.onChange}
                height={400}
                placeholder="Comprehensive product description..."
              />
            )}
          />
        </div>
      </div>

      {/* Brand / Shop quick add — newly created item is auto-selected */}
      <BrandQuickAddModal
        visible={brandModalOpen}
        onCancel={() => setBrandModalOpen(false)}
        onSuccess={(item) => {
          setAddedBrands((cur) => [...cur, { label: item.name, value: item.id }]);
          if (shopScoped && !hasPermission("stores.update")) {
            // Selecting it would be reverted at once (the selected shop(s) don't
            // carry it and this user can't link it) — explain instead.
            toast(
              "Brand created, but not selected: the selected shop(s) don't carry it yet and you can't edit shops. Ask a shop admin to link it.",
              { icon: "ℹ️", duration: 7000 },
            );
            return;
          }
          setValue("brandId", item.id, { shouldDirty: true, shouldValidate: true });
          linkToSelectedShops("brand", item.id);
        }}
      />
      <ShopQuickAddModal
        visible={shopModalOpen}
        onCancel={() => setShopModalOpen(false)}
        onSuccess={handleShopCreated}
      />

      {/* Reusable Entity Modals */}
      {modalType === "category" && (
        <CategoryEntityModal
          visible={modalOpen}
          title="Add New Category"
          defaultParentId={categoryId || undefined}
          onCancel={() => setModalOpen(false)}
          onSuccess={handleEntityCreated}
        />
      )}

      {modalType === "sizeChart" && (
        <SizeChartModal
          visible={modalOpen}
          onCancel={() => setModalOpen(false)}
          onSuccess={handleEntityCreated}
        />
      )}
    </div>
  );
}
