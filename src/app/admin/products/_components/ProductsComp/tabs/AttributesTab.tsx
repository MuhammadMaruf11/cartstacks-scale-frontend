/* eslint-disable react-hooks/preserve-manual-memoization */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useMemo, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import {
  Alert,
  Button,
  Collapse,
  Empty,
  Input,
  Popconfirm,
  Select,
  Skeleton,
  Tag,
} from "antd";
import {
  DeleteOutlined,
  PlusOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import Link from "next/link";
import { ProductFormValues } from "../types";
import {
  AttributeDef,
  INPUT_TYPE_BY_KEY,
  SelectedAttribute,
  initialSelection,
  isOptionType,
  validateSelection,
} from "@/lib/attributeEngine";
import { useAttributeCatalogContext } from "../attributes/AttributeCatalogContext";
import AttributeValueInput from "../attributes/AttributeValueInput";

const UNGROUPED = "Ungrouped";

export default function AttributesTab() {
  const { control, setValue, getValues, formState } =
    useFormContext<ProductFormValues>();
  const selected = (useWatch({ control, name: "attributes" }) ??
    []) as SelectedAttribute[];
  const { defs, list, isLoading, isError, refetch } =
    useAttributeCatalogContext();
  const [filter, setFilter] = useState("");

  const selectedIds = useMemo(
    () => new Set(selected.map((s) => s.attributeId)),
    [selected],
  );
  const errors = useMemo(
    () => validateSelection(selected, defs),
    [selected, defs],
  );
  const showErrors = formState.submitCount > 0;

  const write = (next: SelectedAttribute[]) =>
    setValue("attributes", next as any, { shouldDirty: true });

  const add = (id: string) => {
    const def = defs.get(id);
    if (!def || selectedIds.has(id)) return;
    write([...selected, initialSelection(def)]);
  };

  const patch = (id: string, change: Partial<SelectedAttribute>) =>
    write(
      selected.map((s) => (s.attributeId === id ? { ...s, ...change } : s)),
    );

  const remove = (def: AttributeDef) => {
    write(selected.filter((s) => s.attributeId !== def.id));
    if (def.usage === "VARIATION") {
      // The variations no longer carry a value for this attribute. They may
      // now be incomplete or duplicates — the Variations tab flags that.
      const variations = getValues("variations") ?? [];
      setValue(
        "variations",
        variations.map((v: any) => ({
          ...v,
          attributeValues: (v.attributeValues ?? []).filter(
            (x: any) => x.attributeId !== def.id,
          ),
        })) as any,
        { shouldDirty: true },
      );
    }
  };

  // ---- picker options, grouped by attribute group ----
  const pickerOptions = useMemo(() => {
    const byGroup = new Map<string, AttributeDef[]>();
    for (const d of list) {
      if (!d.isActive || selectedIds.has(d.id)) continue;
      const g = d.attributeCategory?.name ?? UNGROUPED;
      byGroup.set(g, [...(byGroup.get(g) ?? []), d]);
    }
    return [...byGroup.entries()].map(([group, items]) => ({
      label: group,
      options: items.map((d) => ({
        value: d.id,
        label: `${d.name} · ${d.usage === "VARIATION" ? "Variation" : "Specification"} · ${INPUT_TYPE_BY_KEY[d.inputType].label}`,
        searchText: `${d.name} ${d.code} ${group}`.toLowerCase(),
      })),
    }));
  }, [list, selectedIds]);

  const selectedDefs = selected
    .map((s) => defs.get(s.attributeId))
    .filter((d): d is AttributeDef => !!d);
  const variationDefs = selectedDefs.filter((d) => d.usage === "VARIATION");
  const specDefs = selectedDefs
    .filter((d) => d.usage === "SPECIFICATION")
    .filter(
      (d) => !filter || d.name.toLowerCase().includes(filter.toLowerCase()),
    );

  const specGroups = useMemo(() => {
    const m = new Map<string, AttributeDef[]>();
    for (const d of specDefs) {
      const g = d.attributeCategory?.name ?? UNGROUPED;
      m.set(g, [...(m.get(g) ?? []), d]);
    }
    return [...m.entries()];
  }, [specDefs]);

  const totalSpecs = selectedDefs.filter(
    (d) => d.usage === "SPECIFICATION",
  ).length;

  if (isLoading) return <Skeleton active paragraph={{ rows: 5 }} />;

  return (
    <div className="space-y-6">
      {isError && (
        <Alert
          type="error"
          showIcon
          title="Couldn't load attributes"
          description="There was an error loading the attributes. Please try again."
          action={
            <Button size="small" onClick={refetch}>
              Retry
            </Button>
          }
        />
      )}

      {/* Step 1: choose attributes */}
      <section className="rounded-xl border border-border-subtle p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="admin-section-title">
              1 · Choose the attributes this product needs
            </h3>
            <p className="text-xs text-text-secondary/70">
              Variation attributes (Size, Color…) create variations.
              Specification attributes are product information.
            </p>
          </div>
          <div className="flex gap-2">
            <Button size="small" icon={<ReloadOutlined />} onClick={refetch}>
              Refresh
            </Button>
            <Link href="/admin/products/attributes/create" target="_blank">
              <Button size="small" icon={<PlusOutlined />}>
                New attribute
              </Button>
            </Link>
          </div>
        </div>

        <Select
          showSearch
          value={null as any}
          placeholder="Search attributes by name, code or group…"
          className="w-full"
          filterOption={(input, option: any) =>
            (option?.searchText ?? "").includes(input.toLowerCase())
          }
          options={pickerOptions as any}
          onSelect={(v: any) => add(v)}
          notFoundContent={
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={
                list.length === 0
                  ? "No attributes exist yet — create one first."
                  : "No more attributes to add."
              }
            />
          }
        />
      </section>

      {selected.length === 0 && (
        <Empty description="No attributes selected. Add some above, or leave empty for a simple product with one price and stock." />
      )}

      {/* Variation attributes */}
      {variationDefs.length > 0 && (
        <section className="rounded-xl border border-secondary/20 bg-secondary/5 p-4">
          <h3 className="mb-1 text-sm font-semibold text-text-secondary">
            Variation attributes
          </h3>
          <p className="mb-3 text-xs text-text-secondary/70">
            Pick their values in the <b>Variations</b> tab — that is where
            combinations are generated.
          </p>
          <div className="flex flex-wrap gap-2">
            {variationDefs.map((d) => (
              <div
                key={d.id}
                className="flex items-center gap-2 rounded-lg border border-secondary/20 bg-white px-3 py-1.5"
              >
                <span className="text-sm font-medium text-text-secondary">
                  {d.name}
                </span>
                <Tag className="m-0">
                  {INPUT_TYPE_BY_KEY[d.inputType].label}
                </Tag>
                {!d.isActive && (
                  <Tag color="orange" className="m-0">
                    Inactive
                  </Tag>
                )}
                <Popconfirm
                  title="Remove this variation attribute?"
                  description="Existing variations lose their value for it and may become duplicates. The global attribute is not deleted."
                  okText="Remove"
                  onConfirm={() => remove(d)}
                >
                  <Button
                    type="text"
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                    aria-label={`Remove ${d.name}`}
                  />
                </Popconfirm>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Step 2: specification values */}
      {totalSpecs > 0 && (
        <section className="rounded-xl border border-border-subtle p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="admin-section-title">
              2 · Fill in the product details
            </h3>
            {totalSpecs > 6 && (
              <Input.Search
                allowClear
                placeholder="Filter selected…"
                className="w-56"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
            )}
          </div>

          <Collapse
            defaultActiveKey={specGroups.map(([g]) => g)}
            key={specGroups.map(([g]) => g).join("|")}
            items={specGroups.map(([group, items]) => ({
              key: group,
              label: (
                <span className="font-medium">
                  {group}{" "}
                  <span className="text-xs text-text-muted">
                    ({items.length})
                  </span>
                </span>
              ),
              children: (
                <div className="grid grid-cols-1 gap-x-6 gap-y-4 md:grid-cols-2">
                  {items.map((def) => {
                    const sel = selected.find((s) => s.attributeId === def.id)!;
                    const err = showErrors ? errors[def.id] : undefined;
                    return (
                      <div key={def.id} className="min-w-0">
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <label className="text-sm font-medium text-text-secondary">
                            {def.name}
                            {def.isRequired && (
                              <span className="ml-0.5 text-badge-discount">*</span>
                            )}
                            {!def.isActive && (
                              <Tag color="orange" className="ml-2">
                                Inactive
                              </Tag>
                            )}
                          </label>
                          <Popconfirm
                            title="Remove from this product?"
                            description="Only detaches it here; the attribute itself stays."
                            okText="Remove"
                            onConfirm={() => remove(def)}
                          >
                            <Button
                              type="text"
                              size="small"
                              danger
                              icon={<DeleteOutlined />}
                              aria-label={`Remove ${def.name}`}
                            />
                          </Popconfirm>
                        </div>
                        <AttributeValueInput
                          def={def}
                          status={err ? "error" : undefined}
                          value={sel.value}
                          optionIds={sel.optionIds}
                          onValue={(v) => patch(def.id, { value: v })}
                          onOptionIds={(ids) =>
                            patch(def.id, { optionIds: ids })
                          }
                        />
                        {def.helpText && !err && (
                          <p className="mt-1 text-xs text-text-muted">
                            {def.helpText}
                          </p>
                        )}
                        {err && (
                          <p className="mt-1 text-xs text-badge-discount">{err}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              ),
            }))}
          />
          {specDefs.length === 0 && filter && (
            <p className="mt-3 text-sm text-text-secondary/70">
              No selected attribute matches “{filter}”.
            </p>
          )}
        </section>
      )}

      {selectedDefs.some(
        (d) => !isOptionType(d.inputType) && d.inputType === "FILE",
      ) && (
        <p className="text-xs text-text-muted">
          Images upload to the media library; documents are linked by URL.
        </p>
      )}
    </div>
  );
}
