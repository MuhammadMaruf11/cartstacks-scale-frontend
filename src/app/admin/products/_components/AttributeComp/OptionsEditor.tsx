"use client";

import { useState } from "react";
import { Button, ColorPicker, Input, Switch, Tooltip } from "antd";
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  DeleteOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import { AttributeInputType, normalizeKey } from "@/lib/attributeEngine";
import ImageUrlField from "./ImageUrlField";

export interface OptionRow {
  /** React key; stable across edits */
  key: string;
  /** present for options that already exist in the database */
  id?: string;
  /** stable value key of an existing option */
  value?: string;
  label: string;
  colorHex?: string | null;
  imageUrl?: string | null;
  isActive: boolean;
}

interface OptionsEditorProps {
  inputType: AttributeInputType;
  value: OptionRow[];
  onChange: (rows: OptionRow[]) => void;
}

let counter = 0;
export const newOptionKey = () => `new-${Date.now()}-${counter++}`;

export function emptyOption(inputType: AttributeInputType): OptionRow {
  return {
    key: newOptionKey(),
    label: "",
    colorHex: inputType === "COLOR" ? "#000000" : null,
    imageUrl: null,
    isActive: true,
  };
}

/** Returns an error message per row key (empty label, duplicate, missing hex/image). */
export function validateOptions(
  inputType: AttributeInputType,
  rows: OptionRow[],
): Record<string, string> {
  const errors: Record<string, string> = {};
  const seen = new Map<string, string>();
  for (const r of rows) {
    const k = normalizeKey(r.label);
    if (!k) {
      errors[r.key] = "Label is required";
      continue;
    }
    const first = seen.get(k);
    if (first) {
      errors[r.key] = "Duplicate option";
      errors[first] = errors[first] ?? "Duplicate option";
    } else {
      seen.set(k, r.key);
    }
    if (inputType === "COLOR" && !r.colorHex) errors[r.key] = "Pick a color";
    if (inputType === "SWATCH" && !r.imageUrl) errors[r.key] = "Add an image";
  }
  return errors;
}

export default function OptionsEditor({
  inputType,
  value,
  onChange,
}: OptionsEditorProps) {
  const [bulk, setBulk] = useState("");
  const errors = validateOptions(inputType, value);

  const update = (key: string, patch: Partial<OptionRow>) =>
    onChange(value.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= value.length) return;
    const next = [...value];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const addBulk = () => {
    const existing = new Set(value.map((r) => normalizeKey(r.label)));
    const labels = bulk
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const fresh: OptionRow[] = [];
    for (const label of labels) {
      const k = normalizeKey(label);
      if (existing.has(k)) continue; // silently skip duplicates
      existing.add(k);
      fresh.push({ ...emptyOption(inputType), label });
    }
    if (fresh.length) onChange([...value, ...fresh]);
    setBulk("");
  };

  return (
    <div className="space-y-3">
      {value.length === 0 && (
        <div className="rounded-lg border border-dashed border-border-subtle bg-surface-bg p-4 text-center text-sm text-text-secondary/70">
          No options yet. Add them one by one, or paste several below.
        </div>
      )}

      <ul className="space-y-2">
        {value.map((row, index) => (
          <li
            key={row.key}
            className={`flex flex-wrap items-center gap-2 rounded-lg border bg-white p-2 ${
              errors[row.key] ? "border-badge-discount/30" : "border-border-subtle"
            }`}
          >
            <span className="w-6 shrink-0 text-center text-xs text-text-muted">
              {index + 1}
            </span>

            {inputType === "COLOR" && (
              <ColorPicker
                value={row.colorHex ?? "#000000"}
                format="hex"
                disabledAlpha
                onChange={(_, hex) => update(row.key, { colorHex: hex })}
              />
            )}

            <Input
              value={row.label}
              onChange={(e) => update(row.key, { label: e.target.value })}
              placeholder="Option label"
              status={errors[row.key] ? "error" : undefined}
              className="min-w-40 flex-1"
              maxLength={120}
              aria-label={`Option ${index + 1} label`}
            />

            {inputType === "SWATCH" && (
              <div className="w-72 max-w-full">
                <ImageUrlField
                  compact
                  spec="swatch"
                  label="Swatch image"
                  value={row.imageUrl}
                  onChange={(url) => update(row.key, { imageUrl: url ?? null })}
                  placeholder="Swatch image"
                />
              </div>
            )}

            <Tooltip title={row.isActive ? "Active" : "Inactive — hidden from new products"}>
              <Switch
                size="small"
                checked={row.isActive}
                onChange={(checked) => update(row.key, { isActive: checked })}
              />
            </Tooltip>

            <Button
            className="mb-0!"
              size="small"
              icon={<ArrowUpOutlined />}
              disabled={index === 0}
              onClick={() => move(index, -1)}
              aria-label="Move up"
            />
            <Button
            className="mb-0!"
              size="small"
              icon={<ArrowDownOutlined />}
              disabled={index === value.length - 1}
              onClick={() => move(index, 1)}
              aria-label="Move down"
            />
            <Button
              size="small"
              danger
              icon={<DeleteOutlined />}
              onClick={() => onChange(value.filter((r) => r.key !== row.key))}
              aria-label="Remove option"
            />

            {errors[row.key] && (
              <span className="basis-full pl-8 text-xs text-badge-discount">
                {errors[row.key]}
              </span>
            )}
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-start gap-2">
        <Button
          icon={<PlusOutlined />}
          onClick={() => onChange([...value, emptyOption(inputType)])}
        >
          Add option
        </Button>
        {inputType !== "SWATCH" && (
          <div className="flex min-w-64 flex-1 items-start gap-2">
            <Input.TextArea
              value={bulk}
              onChange={(e) => setBulk(e.target.value)}
              placeholder="Paste several: S, M, L, XL (comma or one per line)"
              autoSize={{ minRows: 1, maxRows: 4 }}
            />
            <Button onClick={addBulk} disabled={!bulk.trim()}>
              Add all
            </Button>
          </div>
        )}
      </div>
      <p className="text-xs text-text-secondary/70">
        Options already used by a product can&apos;t be deleted — switch them to
        inactive instead and they stop appearing for new products.
      </p>
    </div>
  );
}
