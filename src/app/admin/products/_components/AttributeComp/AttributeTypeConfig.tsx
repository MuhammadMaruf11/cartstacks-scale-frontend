"use client";

import { Form, Input, InputNumber, Select } from "antd";
import { AttributeInputType, AttributeConfig } from "@/lib/attributeEngine";

// Only the settings that apply to the chosen input type are rendered.
// Field names live under `config.*` in the parent antd Form.

/** Config keys that are meaningful for each type (everything else is dropped). */
export const CONFIG_KEYS: Record<AttributeInputType, (keyof AttributeConfig)[]> = {
  SHORT_TEXT: ["minLength", "maxLength", "pattern"],
  LONG_TEXT: ["minLength", "maxLength"],
  NUMBER: ["min", "max", "step", "unit"],
  DECIMAL: ["min", "max", "step", "precision", "unit"],
  MEASUREMENT: ["min", "max", "precision", "units", "unit"],
  RANGE: ["min", "max", "step", "unit"],
  DATE: ["minDate", "maxDate"],
  FILE: ["accept"],
  CHECKBOX: [],
  SELECT: ["optionDisplay"],
  RADIO: ["optionDisplay"],
  MULTI_SELECT: ["optionDisplay", "minSelections", "maxSelections"],
  COLOR: ["optionDisplay"],
  SWATCH: ["optionDisplay"],
};

export function pickConfig(
  type: AttributeInputType,
  raw: Record<string, unknown> | undefined,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of CONFIG_KEYS[type]) {
    const v = raw?.[k];
    if (v === undefined || v === null || v === "") continue;
    if (Array.isArray(v) && v.length === 0) continue;
    out[k] = v;
  }
  return out;
}

const DISPLAY_OPTIONS: Partial<
  Record<AttributeInputType, { label: string; value: string }[]>
> = {
  SELECT: [
    { label: "Dropdown", value: "dropdown" },
    { label: "Buttons", value: "buttons" },
  ],
  RADIO: [{ label: "Buttons", value: "buttons" }],
  MULTI_SELECT: [
    { label: "Dropdown", value: "dropdown" },
    { label: "Chips", value: "chips" },
  ],
  COLOR: [
    { label: "Color swatches", value: "swatch" },
    { label: "Dropdown", value: "dropdown" },
  ],
  SWATCH: [
    { label: "Image swatches", value: "swatch" },
    { label: "Dropdown", value: "dropdown" },
  ],
};

const num = <InputNumber className="w-full" />;

/**
 * `essential` = the setting a type cannot work without (only the allowed
 * units of a measurement); shown in the main flow. `advanced` = optional
 * validation/display tuning; shown inside the collapsed "Advanced settings".
 */
export default function AttributeTypeConfig({
  inputType,
  part = "advanced",
}: {
  inputType: AttributeInputType;
  part?: "essential" | "advanced";
}) {
  if (part === "essential") {
    if (inputType !== "MEASUREMENT") return null;
    return (
      <Form.Item
        label="Allowed units"
        name={["config", "units"]}
        rules={[{ required: true, message: "Add at least one unit" }]}
        tooltip="Type a unit and press enter, e.g. kg, g, lb"
      >
        <Select mode="tags" open={false} placeholder="kg, g, lb" tokenSeparators={[","]} />
      </Form.Item>
    );
  }
  switch (inputType) {
    case "SHORT_TEXT":
    case "LONG_TEXT":
      return (
        <div className="grid grid-cols-1 gap-x-4 md:grid-cols-3">
          <Form.Item label="Minimum length" name={["config", "minLength"]}>
            <InputNumber className="w-full" min={0} precision={0} />
          </Form.Item>
          <Form.Item label="Maximum length" name={["config", "maxLength"]}>
            <InputNumber className="w-full" min={1} precision={0} />
          </Form.Item>
          {inputType === "SHORT_TEXT" && (
            <Form.Item
              label="Format (regex)"
              name={["config", "pattern"]}
              tooltip="Optional. Example: ^[A-Z]{2}-\d{4}$"
            >
              <Input placeholder="^[A-Z0-9-]+$" />
            </Form.Item>
          )}
        </div>
      );

    case "NUMBER":
    case "DECIMAL":
      return (
        <div className="grid grid-cols-2 gap-x-4 md:grid-cols-5">
          <Form.Item label="Minimum" name={["config", "min"]}>{num}</Form.Item>
          <Form.Item label="Maximum" name={["config", "max"]}>{num}</Form.Item>
          <Form.Item label="Step" name={["config", "step"]}>
            <InputNumber className="w-full" min={0} />
          </Form.Item>
          {inputType === "DECIMAL" && (
            <Form.Item label="Decimal places" name={["config", "precision"]}>
              <InputNumber className="w-full" min={0} max={6} precision={0} />
            </Form.Item>
          )}
          <Form.Item label="Unit label" name={["config", "unit"]} tooltip="Shown next to the value, e.g. inch">
            <Input maxLength={20} placeholder="inch" />
          </Form.Item>
        </div>
      );

    case "MEASUREMENT":
      // Allowed units live in the essential part (required).
      return (
        <div className="grid grid-cols-2 gap-x-4 md:grid-cols-3">
          <Form.Item label="Minimum" name={["config", "min"]}>{num}</Form.Item>
          <Form.Item label="Maximum" name={["config", "max"]}>{num}</Form.Item>
          <Form.Item label="Decimal places" name={["config", "precision"]}>
            <InputNumber className="w-full" min={0} max={6} precision={0} />
          </Form.Item>
        </div>
      );

    case "RANGE":
      return (
        <div className="grid grid-cols-2 gap-x-4 md:grid-cols-4">
          <Form.Item label="Lowest allowed" name={["config", "min"]}>{num}</Form.Item>
          <Form.Item label="Highest allowed" name={["config", "max"]}>{num}</Form.Item>
          <Form.Item label="Step" name={["config", "step"]}>
            <InputNumber className="w-full" min={0} />
          </Form.Item>
          <Form.Item label="Unit label" name={["config", "unit"]}>
            <Input maxLength={20} placeholder="°C" />
          </Form.Item>
        </div>
      );

    case "DATE":
      return (
        <div className="grid grid-cols-1 gap-x-4 md:grid-cols-2">
          <Form.Item label="Earliest date" name={["config", "minDate"]}>
            <Input type="date" />
          </Form.Item>
          <Form.Item label="Latest date" name={["config", "maxDate"]}>
            <Input type="date" />
          </Form.Item>
        </div>
      );

    case "FILE":
      return (
        <Form.Item
          label="Accepted file type"
          name={["config", "accept"]}
          extra="Images upload to the media library. Documents are linked by URL."
        >
          <Select
            options={[
              { label: "Image", value: "image" },
              { label: "Document (link)", value: "document" },
              { label: "Any", value: "any" },
            ]}
          />
        </Form.Item>
      );

    case "CHECKBOX":
      return (
        <p className="text-sm text-text-secondary/70">
          A checkbox has no validation settings.
        </p>
      );

    default:
      return (
        <div className="grid grid-cols-1 gap-x-4 md:grid-cols-3">
          <Form.Item label="Display style" name={["config", "optionDisplay"]}>
            <Select options={DISPLAY_OPTIONS[inputType] ?? []} />
          </Form.Item>
          {inputType === "MULTI_SELECT" && (
            <>
              <Form.Item label="Minimum selections" name={["config", "minSelections"]}>
                <InputNumber className="w-full" min={0} precision={0} />
              </Form.Item>
              <Form.Item label="Maximum selections" name={["config", "maxSelections"]}>
                <InputNumber className="w-full" min={1} precision={0} />
              </Form.Item>
            </>
          )}
        </div>
      );
  }
}
