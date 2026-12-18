"use client";

import { useState } from "react";
import { Button, Select, Tag } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import {
  AttributeDef,
  ValuePool,
  VariationValue,
  addToPool,
  formatFreeValue,
  isOptionType,
  selectableOptions,
  valueKeyOf,
} from "@/lib/attributeEngine";
import AttributeValueInput from "../attributes/AttributeValueInput";

interface Props {
  def: AttributeDef;
  pool: ValuePool;
  onChange: (pool: ValuePool) => void;
}

const CHIP_LIMIT = 24;

// স্পেশাল কালার (Multicolor/Random) বা নরমাল কালারের স্টাইল নির্ধারণ করার ফাংশন
const getColorStyle = (label?: string | null, colorHex?: string | null) => {
  const name = label?.toLowerCase().trim();

  if (name === "multicolor") {
    return {
      background:
        "linear-gradient(135deg, red, orange, yellow, green, blue, indigo, violet)",
    };
  }

  if (name === "random") {
    return {
      background:
        "repeating-linear-gradient(45deg, #ccc, #ccc 2px, #fff 2px, #fff 6px)",
    };
  }

  return { backgroundColor: colorHex || "#000000" };
};

export default function ValuePoolEditor({ def, pool, onChange }: Props) {
  const current = pool[def.id] ?? [];
  const [draft, setDraft] = useState<unknown>(undefined);
  const [hint, setHint] = useState<string | null>(null);

  // ----------------------------------------------------- option-based
  if (isOptionType(def.inputType)) {
    const selectedIds = current.map((v) => v.optionId as string);
    const options = selectableOptions(def, selectedIds);
    const setIds = (ids: string[]) =>
      onChange({
        ...pool,
        [def.id]: ids.map((id) => ({ attributeId: def.id, optionId: id })),
      });

    if (options.length > CHIP_LIMIT) {
      return (
        <Select
          mode="multiple"
          showSearch
          className="w-full"
          placeholder={`Select ${def.name} values`}
          value={selectedIds}
          onChange={setIds}
          options={options.map((o) => ({ value: o.id, label: o.label }))}
        />
      );
    }

    return (
      <div>
        <div className="flex flex-wrap gap-2">
          {options.map((o) => {
            const on = selectedIds.includes(o.id);
            const isColorType =
              (o.colorHex !== undefined && o.colorHex !== null) ||
              [
                "black",
                "white",
                "red",
                "blue",
                "green",
                "multicolor",
                "random",
              ].includes(o.label?.toLowerCase() || "");

            return (
              <button
                key={o.id}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  setIds(
                    on
                      ? selectedIds.filter((x) => x !== o.id)
                      : [...selectedIds, o.id],
                  )
                }
                className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-1 text-sm transition ${
                  on
                    ? "border-primary bg-primary/5 text-primary"
                    : "border-border-subtle bg-white text-text-secondary hover:border-border-subtle"
                } ${o.isActive ? "" : "opacity-60"}`}
              >
                {o.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={o.imageUrl}
                    alt=""
                    className="h-4 w-4 rounded object-cover"
                  />
                ) : isColorType ? (
                  <span
                    className="inline-block h-3.5 w-3.5 rounded-full border border-border-subtle"
                    style={getColorStyle(o.label, o.colorHex)}
                  />
                ) : null}
                {o.label}
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex gap-3 text-xs">
          <button
            type="button"
            className="text-primary hover:underline"
            onClick={() =>
              setIds(options.filter((o) => o.isActive).map((o) => o.id))
            }
          >
            Select all
          </button>
          <button
            type="button"
            className="text-text-secondary/70 hover:underline"
            onClick={() => setIds([])}
          >
            Clear
          </button>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------- free-value
  const tryAdd = () => {
    const res = addToPool(def, pool, { attributeId: def.id, value: draft });
    if (!res.added) {
      setHint(res.reason ?? "Can't add that value.");
      return;
    }
    setHint(null);
    onChange(res.pool);
    setDraft(undefined);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-start gap-2">
        <div
          className="min-w-0 flex-1"
          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), tryAdd())}
        >
          <AttributeValueInput
            def={def}
            value={draft}
            onValue={(v) => {
              setDraft(v);
              setHint(null);
            }}
          />
        </div>
        <Button icon={<PlusOutlined />} onClick={tryAdd}>
          Add
        </Button>
      </div>
      {hint && <p className="text-xs text-badge-flash">{hint}</p>}
      <div className="flex flex-wrap gap-2">
        {current.map((v: VariationValue) => (
          <Tag
            key={valueKeyOf(def, v)}
            closable
            onClose={() =>
              onChange({
                ...pool,
                [def.id]: current.filter(
                  (x) => valueKeyOf(def, x) !== valueKeyOf(def, v),
                ),
              })
            }
          >
            {formatFreeValue(def, v.value)}
          </Tag>
        ))}
        {current.length === 0 && (
          <span className="text-xs text-text-muted">No values added yet.</span>
        )}
      </div>
    </div>
  );
}
