/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useMemo, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import {
  Alert,
  Button,
  InputNumber,
  Input,
  Select,
  Modal,
  Popconfirm,
} from "antd";
import toast from "react-hot-toast";
import WholePriceInput from "@/components/admin/WholePriceInput";
import { bulkChangeIssues, calcSalePrice as calcWholeSalePrice, allVariationPriceIssues } from "@/lib/wholePrice";
import { PlusOutlined, ThunderboltOutlined } from "@ant-design/icons";

import { ProductFormValues, ProductVariation } from "../types";
import VariationForm from "../variations/VariationForm";
import VariationTable, {
  calcSalePrice,
  rowStatuses,
  VariationRefCounts,
} from "../variations/VariationTable";
import VariationBulkBar, {
  BulkChange,
  EMPTY_FILTERS,
  VariationFilters,
  applyBulkChange,
  filterVariationIndexes,
} from "../variations/VariationBulkBar";
import { useVariationReferences } from "@/hooks/useProducts";
import ValuePoolEditor from "../variations/ValuePoolEditor";
import { useAttributeCatalogContext } from "../attributes/AttributeCatalogContext";
import {
  AttributeDef,
  MAX_GENERATED_COMBINATIONS,
  SelectedAttribute,
  ValuePool,
  VariationValue,
  combinationKeyOf,
  countCombinations,
  generateCombinations,
  slugify,
  valueKeyOf,
  variantLabelOf,
} from "@/lib/attributeEngine";

const toPayloadValue = (v: VariationValue) => ({
  attributeId: v.attributeId,
  optionId: v.optionId,
  value: v.value,
});

export default function VariationsTab() {
  const { control, setValue, getValues } = useFormContext<ProductFormValues>();
  const { defs, productId } = useAttributeCatalogContext();

  const variations = (useWatch({ control, name: "variations" }) ??
    []) as ProductVariation[];
  const selected = (useWatch({ control, name: "attributes" }) ??
    []) as SelectedAttribute[];

  const variationDefs = useMemo(
    () =>
      selected
        .map((s) => defs.get(s.attributeId))
        .filter((d): d is AttributeDef => !!d && d.usage === "VARIATION"),
    [selected, defs],
  );
  const statuses = useMemo(
    () => rowStatuses(variations, variationDefs),
    [variations, variationDefs],
  );
  const keys = useMemo(
    () =>
      variations.map((v) =>
        combinationKeyOf(variationDefs, v.attributeValues as VariationValue[]),
      ),
    [variations, variationDefs],
  );

  // ---------------------------------------------------------- value pool
  const [pool, setPool] = useState<ValuePool>({});

  // Seed / re-sync the pool from the variations that already exist (edit
  // mode, or after attributes were added/removed) WITHOUT discarding what the
  // admin has already picked.
  useEffect(() => {
    setPool((cur) => {
      const next: ValuePool = {};
      for (const def of variationDefs) {
        const existing = cur[def.id] ?? [];
        const seen = new Set(existing.map((v) => valueKeyOf(def, v)));
        const merged = [...existing];
        for (const v of variations) {
          const val = (v.attributeValues as VariationValue[] | undefined)?.find(
            (x) => x.attributeId === def.id,
          );
          const k = valueKeyOf(def, val);
          if (val && k && !seen.has(k)) {
            seen.add(k);
            merged.push({
              attributeId: def.id,
              optionId: val.optionId,
              value: val.value,
            });
          }
        }
        next[def.id] = merged;
      }
      return next;
    });
    // only when the attribute set or number of variations changes
  }, [variationDefs.map((d) => d.id).join(","), variations.length]);

  // ------------------------------------------- filters / selection / bulk
  const [filters, setFilters] = useState<VariationFilters>(EMPTY_FILTERS);
  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set());

  // Purchase / order / cart references for saved variations (edit mode).
  const { data: refsRes } = useVariationReferences(productId);
  const references = useMemo(() => {
    const rows: any[] = refsRes?.data?.data ?? refsRes?.data ?? [];
    const map = new Map<string, VariationRefCounts>();
    if (Array.isArray(rows)) {
      rows.forEach((r) =>
        map.set(r.variationId, {
          purchaseItems: r.purchaseItems ?? 0,
          orderItems: r.orderItems ?? 0,
          cartItems: r.cartItems ?? 0,
        }),
      );
    }
    return map;
  }, [refsRes]);

  const visibleIndexes = useMemo(
    () => filterVariationIndexes(variations, variationDefs, statuses, filters),
    [variations, variationDefs, statuses, filters],
  );
  const visibleKey = visibleIndexes.join(",");

  // Selection can only ever contain rows that are currently visible: when a
  // filter hides a selected row it is dropped from the selection, so a bulk
  // action can never touch a row the admin can't see.
  useEffect(() => {
    const visible = new Set(visibleIndexes);
    setSelectedRows((cur) => {
      const next = new Set([...cur].filter((i) => visible.has(i)));
      return next.size === cur.size ? cur : next;
    });
  }, [visibleKey]);

  const selectedIndexes = useMemo(
    () => [...selectedRows].filter((i) => i < variations.length).sort((a, b) => a - b),
    [selectedRows, variations.length],
  );

  const toggleRow = (index: number, checked: boolean) =>
    setSelectedRows((cur) => {
      const next = new Set(cur);
      if (checked) next.add(index);
      else next.delete(index);
      return next;
    });
  const toggleAllVisible = (checked: boolean) =>
    setSelectedRows(checked ? new Set(visibleIndexes) : new Set());

  const refsFor = (index: number) => {
    const id = variations[index]?.id;
    return id ? references.get(id) : undefined;
  };
  const deleteInfo = useMemo(() => {
    let protectedCount = 0;
    let withOrders = 0;
    for (const i of selectedIndexes) {
      const r = refsFor(i);
      if (r && r.purchaseItems > 0) protectedCount++;
      else if (r && r.orderItems > 0) withOrders++;
    }
    return {
      deletable: selectedIndexes.length - protectedCount,
      protectedCount,
      withOrders,
    };
  }, [selectedIndexes, references, variations]);

  const bulkApply = (change: BulkChange) => {
    // Read the live form value (not a stale render) and touch ONLY the
    // selected rows; every other row is passed through unchanged.
    const current = (getValues("variations") ?? []) as ProductVariation[];
    const target = new Set(selectedIndexes);
    // MP07: a bulk price change must leave every touched row with whole-number prices - all or nothing, never rounded
    const issues = bulkChangeIssues(
      current.map((v, i) => ({ ...v, __index: i })).filter((_, i) => target.has(i)),
      change,
    );
    if (issues.length) {
      toast.error(`Nothing was changed. ${issues[0]}${issues.length > 1 ? ` (+${issues.length - 1} more rows)` : ""}`);
      return;
    }
    writeVariations(current.map((v, i) => (target.has(i) ? applyBulkChange(v, change) : v)));
    toast.success(
      `Updated ${target.size} variation${target.size === 1 ? "" : "s"}. Save the product to apply.`,
    );
  };

  const bulkDelete = () => {
    const current = (getValues("variations") ?? []) as ProductVariation[];
    // Variations with purchase records are protected (the server keeps them
    // too) — they stay even if selected.
    const drop = new Set(
      selectedIndexes.filter((i) => {
        const r = refsFor(i);
        return !(r && r.purchaseItems > 0);
      }),
    );
    writeVariations(current.filter((_, i) => !drop.has(i)));
    setSelectedRows(new Set());
    toast.success(
      `Removed ${drop.size} variation${drop.size === 1 ? "" : "s"}. Save the product to apply.`,
    );
  };

  const existingKeySet = useMemo(
    () => new Set(keys.filter(Boolean) as string[]),
    [keys],
  );
  const total = countCombinations(variationDefs, pool);
  const newCombos = useMemo(() => {
    if (total === 0 || total > MAX_GENERATED_COMBINATIONS * 50) return [];
    return generateCombinations(variationDefs, pool).filter(
      (c) => !existingKeySet.has(combinationKeyOf(variationDefs, c) ?? ""),
    );
  }, [variationDefs, pool, existingKeySet, total]);
  const tooMany = total > MAX_GENERATED_COMBINATIONS;
  const poolKeys = useMemo(() => {
    const s = new Set<string>();
    if (total === 0 || total > MAX_GENERATED_COMBINATIONS * 50) return s;
    generateCombinations(variationDefs, pool).forEach((c) => {
      const k = combinationKeyOf(variationDefs, c);
      if (k) s.add(k);
    });
    return s;
  }, [variationDefs, pool, total]);
  const outsideSelection = variations
    .map((_, i) => i)
    .filter((i) => keys[i] && !poolKeys.has(keys[i] as string));

  // generation defaults
  const [defaultPrice, setDefaultPrice] = useState<number>(0);
  const [defaultPurchasePrice, setDefaultPurchasePrice] = useState<number | undefined>(undefined);
  const [defaultStock, setDefaultStock] = useState<number>(0);
  const [defaultWeight, setDefaultWeight] = useState<number | undefined>(undefined);
  const [defaultDiscountType, setDefaultDiscountType] = useState<any>("NONE");
  const [defaultDiscountValue, setDefaultDiscountValue] = useState<number>(0);
  const [skuPrefix, setSkuPrefix] = useState("");

  const writeVariations = (next: ProductVariation[]) =>
    setValue("variations", next as ProductFormValues["variations"], {
      shouldValidate: true,
      shouldDirty: true,
      shouldTouch: true,
    });

  const generate = () => {
    if (tooMany) return;
    if (newCombos.length === 0) return;
    const priceIssues = allVariationPriceIssues([
      { price: defaultPrice, purchasePrice: defaultPurchasePrice, discountType: defaultDiscountType, discountValue: defaultDiscountValue },
    ]).map((m) => m.replace(/^Variation: /, "Default "));
    if (priceIssues.length) {
      toast.error(priceIssues[0]);
      return;
    }
    const usedSkus = new Set(
      variations.map((v) => (v.sku ?? "").toLowerCase()).filter(Boolean),
    );
    const created: ProductVariation[] = newCombos.map((combo) => {
      let sku = "";
      if (skuPrefix.trim()) {
        const label = slugify(
          variantLabelOf(variationDefs, combo),
        ).toUpperCase();
        const base = `${skuPrefix.trim().toUpperCase()}_${label}`;
        sku = base;
        let n = 2;
        while (usedSkus.has(sku.toLowerCase())) sku = `${base}-${n++}`;
        usedSkus.add(sku.toLowerCase());
      }

      // Initial sale price from the default discount - NOT rounded (a fraction is rejected on save, see lib/wholePrice)
      const calculatedSalePrice = calcWholeSalePrice({
        price: defaultPrice,
        discountType: defaultDiscountType,
        discountValue: defaultDiscountValue,
      });

      return {
        sku,
        price: defaultPrice,
        purchasePrice: defaultPurchasePrice,
        stock: defaultStock,
        weight: defaultWeight,
        discountType: defaultDiscountType,
        discountValue: defaultDiscountValue,
        salePrice: calculatedSalePrice,
        attributeValues: combo.map(toPayloadValue),
      } as ProductVariation;
    });
    // Existing rows (and any edits to them) are left exactly as they are.
    writeVariations([...variations, ...created]);
    toast.success(
      `Added ${created.length} variation${created.length === 1 ? "" : "s"}.`,
    );
  };

  const removeOutside = () => {
    const drop = new Set(
      outsideSelection.filter((i) => {
        const r = refsFor(i);
        return !(r && r.purchaseItems > 0);
      }),
    );
    writeVariations(variations.filter((_, i) => !drop.has(i)));
    setSelectedRows(new Set());
  };

  // ---------------------------------------------------------- modal / edit
  const [modal, setModal] = useState<{ open: boolean; index: number | null }>({
    open: false,
    index: null,
  });
  const close = () => setModal({ open: false, index: null });

  const saveFromModal = (value: ProductVariation) => {
    const processed = {
      ...value,
      salePrice: value.salePrice ?? calcSalePrice(value),
    } as ProductVariation;
    const idx = modal.index;
    writeVariations(
      idx !== null
        ? variations.map((v, i) => (i === idx ? { ...v, ...processed } : v))
        : [...variations, processed],
    );
    close();
  };

  const patchRow = (index: number, patch: Partial<ProductVariation>) => {
    const current = getValues("variations") ?? [];
    writeVariations(
      current.map((v: any, i: number) =>
        i === index ? { ...v, ...patch } : v,
      ),
    );
  };

  const removeRow = (index: number) => {
    writeVariations(variations.filter((_, i) => i !== index));
    // keep the selection pointing at the same rows after the indexes shift
    setSelectedRows(
      (cur) =>
        new Set(
          [...cur].filter((i) => i !== index).map((i) => (i > index ? i - 1 : i)),
        ),
    );
  };

  const otherKeys = (skip: number | null) =>
    keys.filter((k, i) => i !== skip && !!k) as string[];

  const problems = statuses.filter((s) => s !== "ok").length;
  const hasAttrs = variationDefs.length > 0;

  return (
    <div className="space-y-6">
      {/* ------------------------------------------------ choose values + generate */}
      {hasAttrs ? (
        <section className="rounded-xl border border-border-subtle p-4">
          <h3 className="mb-1 text-sm font-semibold text-text-secondary">
            3 · Choose values & generate variations
          </h3>
          <p className="mb-4 text-xs text-text-secondary/70">
            Pick the values to use for this product. Nothing is created until
            you press <b>Generate</b>; existing variations and any edits to them
            are never overwritten.
          </p>

          <div className="space-y-4">
            {variationDefs.map((def) => (
              <div key={def.id}>
                <p className="mb-1.5 text-sm font-medium text-text-secondary">
                  {def.name}
                  <span className="ml-2 text-xs font-normal text-text-muted">
                    {(pool[def.id] ?? []).length} selected
                  </span>
                </p>
                <ValuePoolEditor def={def} pool={pool} onChange={setPool} />
              </div>
            ))}
          </div>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 rounded-lg bg-surface-bg p-3 items-end">
            <div>
              <label className="mb-1 block text-xs text-text-secondary/70">
                Default Sell Price
              </label>
              <WholePriceInput
                className="w-full"
                min={0}
                value={defaultPrice}
                onChange={(v) => setDefaultPrice(v ?? 0)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-text-secondary/70">
                Default Purchase Price
              </label>
              <WholePriceInput
                className="w-full"
                min={0}
                placeholder="Optional"
                value={defaultPurchasePrice}
                onChange={(v) => setDefaultPurchasePrice(v ?? undefined)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-text-secondary/70">
                Default Stock
              </label>
              <InputNumber
                className="w-full"
                min={0}
                precision={0}
                value={defaultStock}
                onChange={(v) => setDefaultStock(v ?? 0)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-text-secondary/70">
                Default Weight
              </label>
              <InputNumber
                className="w-full"
                min={0}
                placeholder="Optional"
                value={defaultWeight}
                onChange={(v) => setDefaultWeight(v ?? undefined)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-text-secondary/70">
                Discount Type
              </label>
              <Select
                className="w-full"
                value={defaultDiscountType}
                onChange={(v) => setDefaultDiscountType(v)}
                options={[
                  { label: "None", value: "NONE" },
                  { label: "Flat (৳)", value: "FLAT" },
                  { label: "Percentage (%)", value: "PERCENTAGE" },
                ]}
              />
            </div>
            {defaultDiscountType !== "NONE" && (
              <div>
                <label className="mb-1 block text-xs text-text-secondary/70">
                  Discount Value
                </label>
                <InputNumber
                  className="w-full"
                  min={0}
                  value={defaultDiscountValue}
                  onChange={(v) => setDefaultDiscountValue(v ?? 0)}
                />
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs text-text-secondary/70">
                SKU prefix
              </label>
              <Input
                value={skuPrefix}
                onChange={(e) => setSkuPrefix(e.target.value)}
                placeholder="TSHIRT"
              />
            </div>
            
            <div className="lg:col-span-4 flex items-center justify-between mt-2 pt-2 border-t border-border-subtle">
              <span className="text-xs text-text-secondary/70">
                {total === 0
                  ? "Select at least one value for every attribute."
                  : tooMany
                    ? `${total} combinations is too many (max ${MAX_GENERATED_COMBINATIONS}). Select fewer values.`
                    : `${newCombos.length} new · ${total - newCombos.length} already exist`}
              </span>
              <Button
                type="primary"
                icon={<ThunderboltOutlined />}
                disabled={tooMany || newCombos.length === 0}
                onClick={generate}
              >
                Generate {newCombos.length > 0 ? `${newCombos.length} ` : ""}
                variation{newCombos.length === 1 ? "" : "s"}
              </Button>
            </div>
          </div>
        </section>
      ) : (
        <Alert
          type="info"
          showIcon
          title="No variation attributes selected"
          description={
            variations.length > 1
              ? undefined
              : "This product has a single price and stock. To sell it in several sizes, colors, etc., add a variation attribute in the Attributes tab."
          }
        />
      )}

      {!hasAttrs && variations.length > 1 && (
        <Alert
          type="error"
          showIcon
          title="Only one variation is allowed without a variation attribute"
          description="Delete the extra variations below, or add a variation attribute in the Attributes tab to keep them."
        />
      )}

      {/* ------------------------------------------------ review table */}
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h3 className="admin-section-title">
            {hasAttrs ? "4 · Review variations" : "Price & stock"}{" "}
            <span className="font-normal text-text-muted">
              ({variations.length})
            </span>
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            {outsideSelection.length > 0 && (
              <Popconfirm
                title={`Remove ${outsideSelection.length} variation(s) outside the selected values?`}
                okText="Remove"
                okButtonProps={{ danger: true }}
                onConfirm={removeOutside}
              >
                <Button size="small">
                  Remove {outsideSelection.length} not in selection
                </Button>
              </Popconfirm>
            )}
            {(hasAttrs || variations.length === 0) && (
              <Button
                icon={<PlusOutlined />}
                onClick={() => setModal({ open: true, index: null })}
              >
                {hasAttrs ? "Add one manually" : "Set price & stock"}
              </Button>
            )}
          </div>
        </div>

        {problems > 0 && (
          <Alert
            className="mb-3"
            type="warning"
            showIcon
            title={`${problems} variation(s) need attention`}
            description={`Fix incomplete or duplicate combinations before saving.`}
          />
        )}

        {hasAttrs && variations.length > 1 && (
          <div className="mb-3">
            <VariationBulkBar
              variations={variations}
              variationDefs={variationDefs}
              filters={filters}
              onFiltersChange={setFilters}
              visibleCount={visibleIndexes.length}
              selectedCount={selectedIndexes.length}
              onSelectAllFiltered={() => toggleAllVisible(true)}
              onClearSelection={() => setSelectedRows(new Set())}
              onBulkApply={bulkApply}
              onBulkDelete={bulkDelete}
              deleteInfo={deleteInfo}
            />
          </div>
        )}

        <VariationTable
          variations={variations}
          variationDefs={variationDefs}
          visibleIndexes={hasAttrs && variations.length > 1 ? visibleIndexes : undefined}
          selection={
            hasAttrs && variations.length > 1
              ? {
                  selected: selectedRows,
                  onToggle: toggleRow,
                  onToggleAll: toggleAllVisible,
                }
              : undefined
          }
          references={references.size > 0 ? references : undefined}
          onEdit={(i) => setModal({ open: true, index: i })}
          onDelete={removeRow}
          onPatch={patchRow}
        />
      </section>

      <Modal
        open={modal.open}
        title={
          modal.index !== null
            ? "Edit variation"
            : hasAttrs
              ? "Add variation"
              : "Price & stock"
        }
        onCancel={close}
        footer={null}
        width={900}
        destroyOnHidden
      >
        {modal.open && (
          <VariationForm
            key={modal.index ?? "new"}
            initialValues={
              modal.index !== null ? variations[modal.index] : undefined
            }
            variationDefs={variationDefs}
            otherKeys={otherKeys(modal.index)}
            isEditing={modal.index !== null}
            onSubmit={saveFromModal}
            onCancel={close}
          />
        )}
      </Modal>
    </div>
  );
} 