"use client";

import { Checkbox, Input, InputNumber, Select, Space, Switch } from "antd";
import {
  AttributeDef,
  MeasurementValue,
  isOptionType,
  selectableOptions,
} from "@/lib/attributeEngine";
import ImageUrlField from "../../AttributeComp/ImageUrlField";
import Image from "next/image";

interface Props {
  def: AttributeDef;
  value?: unknown;
  optionIds?: string[];
  onValue?: (value: unknown) => void;
  onOptionIds?: (ids: string[]) => void;
  status?: "error";
  size?: "small" | "middle" | "large";
}

function OptionSwatch({
  o,
  selected,
}: {
  o: AttributeDef["options"][number];
  selected: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-md border px-2 py-1 text-sm transition ${
        selected
          ? "border-primary bg-primary/5 text-primary"
          : "border-border-subtle bg-white text-text-secondary hover:border-border-subtle"
      }`}
    >
      {o.imageUrl ? (
        <Image
          width={20}
          height={20}
          src={o.imageUrl}
          alt=""
          className="h-5 w-5 rounded object-cover"
        />
      ) : o.colorHex ? (
        <span
          className="inline-block h-4 w-4 rounded-full border border-border-subtle"
          style={{ backgroundColor: o.colorHex }}
        />
      ) : null}
      {o.label}
    </span>
  );
}

export default function AttributeValueInput({
  def,
  value,
  optionIds = [],
  onValue,
  onOptionIds,
  status,
  size = "middle",
}: Props) {
  const c = def.config ?? {};

  // ------------------------------------------------------------------ options
  if (isOptionType(def.inputType)) {
    const options = selectableOptions(def, optionIds);
    const display = c.optionDisplay;
    const multiple = def.inputType === "MULTI_SELECT";

    // swatch / button style single-select
    if (
      !multiple &&
      (display === "swatch" ||
        display === "buttons" ||
        def.inputType === "RADIO")
    ) {
      return (
        <div
          className="flex flex-wrap gap-2"
          role="radiogroup"
          aria-label={def.name}
        >
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={optionIds[0] === o.id}
              onClick={() =>
                onOptionIds?.(
                  optionIds[0] === o.id && !def.isRequired ? [] : [o.id],
                )
              }
            >
              <OptionSwatch o={o} selected={optionIds[0] === o.id} />
            </button>
          ))}
        </div>
      );
    }

    if (multiple && display === "chips") {
      return (
        <Checkbox.Group
          value={optionIds}
          onChange={(vals) => onOptionIds?.(vals as string[])}
          className="flex flex-wrap gap-2"
        >
          {options.map((o) => (
            <Checkbox key={o.id} value={o.id}>
              {o.label}
            </Checkbox>
          ))}
        </Checkbox.Group>
      );
    }

    return (
      <Select
        size={size}
        status={status}
        className="w-full"
        mode={multiple ? "multiple" : undefined}
        allowClear
        showSearch
        optionFilterProp="label"
        placeholder={
          def.placeholder || (multiple ? "Select one or more" : "Select")
        }
        value={multiple ? optionIds : (optionIds[0] ?? undefined)}
        onChange={(v) =>
          onOptionIds?.(
            v === undefined || v === null ? [] : Array.isArray(v) ? v : [v],
          )
        }
        options={options.map((o) => ({
          value: o.id,
          label: o.label + (o.isActive ? "" : " (inactive)"),
        }))}
      />
    );
  }

  // ------------------------------------------------------------- scalar types
  switch (def.inputType) {
    case "SHORT_TEXT":
      return (
        <Input
          size={size}
          status={status}
          value={(value as string) ?? ""}
          maxLength={c.maxLength ?? 500}
          placeholder={def.placeholder ?? undefined}
          onChange={(e) => onValue?.(e.target.value)}
        />
      );
    case "LONG_TEXT":
      return (
        <Input.TextArea
          status={status}
          rows={3}
          value={(value as string) ?? ""}
          maxLength={c.maxLength ?? 10000}
          showCount={!!c.maxLength}
          placeholder={def.placeholder ?? undefined}
          onChange={(e) => onValue?.(e.target.value)}
        />
      );
    case "NUMBER":
    case "DECIMAL": {
      const numberInput = (
        <InputNumber
          size={size}
          status={status}
          className={c.unit ? "min-w-0 flex-1" : "w-full"}
          value={(value as number | null) ?? null}
          min={c.min}
          max={c.max}
          step={c.step ?? (def.inputType === "DECIMAL" ? 0.1 : 1)}
          precision={def.inputType === "NUMBER" ? 0 : (c.precision ?? 2)}
          placeholder={def.placeholder ?? undefined}
          onChange={(v) => onValue?.(v === null ? undefined : v)}
        />
      );
      return c.unit ? (
        <Space.Compact className="w-full">
          {numberInput}
          <Input
            readOnly
            tabIndex={-1}
            aria-label="Measurement unit"
            value={c.unit}
            className="w-20"
          />
        </Space.Compact>
      ) : numberInput;
    }
    case "MEASUREMENT": {
      const m = (value as MeasurementValue | undefined) ?? {
        value: null,
        unit: c.unit ?? c.units?.[0] ?? "",
      };
      const units = c.units?.length ? c.units : c.unit ? [c.unit] : [];
      return (
        <Space.Compact className="w-full">
          <InputNumber
            size={size}
            status={status}
            className="w-full"
            value={m.value}
            min={c.min}
            max={c.max}
            precision={c.precision ?? 2}
            placeholder={def.placeholder ?? undefined}
            onChange={(v) =>
              onValue?.({ value: v, unit: m.unit || units[0] || "" })
            }
          />
          <Select
            size={size}
            style={{ width: 96 }}
            value={m.unit || units[0]}
            options={units.map((u) => ({ value: u, label: u }))}
            onChange={(u) => onValue?.({ value: m.value, unit: u })}
          />
        </Space.Compact>
      );
    }
    case "RANGE": {
      const r =
        (value as { from?: number | null; to?: number | null } | undefined) ??
        {};
      return (
        <Space.Compact className="w-full">
          <InputNumber
            size={size}
            status={status}
            className={c.unit ? "w-2/5" : "w-1/2"}
            placeholder="From"
            value={r.from ?? null}
            min={c.min}
            max={c.max}
            step={c.step}
            onChange={(v) => onValue?.({ ...r, from: v })}
          />
          <InputNumber
            size={size}
            status={status}
            className={c.unit ? "w-2/5" : "w-1/2"}
            placeholder="To"
            value={r.to ?? null}
            min={c.min}
            max={c.max}
            step={c.step}
            onChange={(v) => onValue?.({ ...r, to: v })}
          />
          {c.unit && (
            <Input
              readOnly
              tabIndex={-1}
              aria-label="Measurement unit"
              value={c.unit}
              className="w-1/5"
            />
          )}
        </Space.Compact>
      );
    }
    case "CHECKBOX":
      return (
        <div className="flex items-center gap-2">
          <Switch checked={value === true} onChange={(v) => onValue?.(v)} />
          <span className="text-sm text-text-secondary/80">
            {value === true ? "Yes" : "No"}
          </span>
        </div>
      );
    case "DATE":
      return (
        <Input
          size={size}
          status={status}
          type="date"
          value={(value as string) ?? ""}
          min={c.minDate}
          max={c.maxDate}
          onChange={(e) => onValue?.(e.target.value || undefined)}
        />
      );
    case "FILE":
      return (
        <ImageUrlField
          value={(value as string) ?? undefined}
          accept={c.accept ?? "any"}
          folder="product-specs"
          onChange={(url) => onValue?.(url)}
        />
      );
    default:
      return null;
  }
}
