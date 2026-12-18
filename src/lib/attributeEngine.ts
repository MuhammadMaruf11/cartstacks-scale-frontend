// DYNAMIC ATTRIBUTE ENGINE — frontend counterpart of
// backend src/modules/attributes/attribute-engine.util.ts.
//
// Presentation metadata + value-identity helpers live here so the attribute
// builder, the product form and the storefront agree. The BACKEND remains the
// authority on validation; nothing here is trusted for security.

export type AttributeInputType =
  | "SHORT_TEXT"
  | "LONG_TEXT"
  | "NUMBER"
  | "DECIMAL"
  | "SELECT"
  | "MULTI_SELECT"
  | "RADIO"
  | "CHECKBOX"
  | "DATE"
  | "COLOR"
  | "SWATCH"
  | "RANGE"
  | "MEASUREMENT"
  | "FILE";

export type AttributeUsage = "VARIATION" | "SPECIFICATION";

export interface AttributeOption {
  id: string;
  label: string;
  value: string;
  colorHex?: string | null;
  imageUrl?: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface AttributeConfig {
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  min?: number;
  max?: number;
  step?: number;
  precision?: number;
  unit?: string;
  units?: string[];
  minDate?: string;
  maxDate?: string;
  optionDisplay?: "dropdown" | "buttons" | "chips" | "swatch";
  minSelections?: number;
  maxSelections?: number;
  accept?: "image" | "document" | "any";
}

export interface AttributeDef {
  id: string;
  name: string;
  code: string;
  inputType: AttributeInputType;
  usage: AttributeUsage;
  isRequired: boolean;
  placeholder?: string | null;
  helpText?: string | null;
  defaultValue?: unknown;
  config: AttributeConfig;
  isActive: boolean;
  sortOrder: number;
  attributeCategoryId?: string | null;
  attributeCategory?: { id: string; name: string; isActive?: boolean } | null;
  options: AttributeOption[];
  _count?: { productLinks: number; options: number };
}

// ---------------------------------------------------------------------------
// Input-type catalogue (drives the visual selector + which settings show)
// ---------------------------------------------------------------------------

export type InputTypeGroup = "Text" | "Numbers" | "Choice" | "Other";

export interface InputTypeMeta {
  type: AttributeInputType;
  label: string;
  description: string;
  group: InputTypeGroup;
  /** values come from a configured option list */
  optionBased: boolean;
  /** one value per variation => may drive variations */
  variationCapable: boolean;
  example: string;
}

export const INPUT_TYPES: InputTypeMeta[] = [
  { type: "SHORT_TEXT", label: "Text", description: "A single line of text", group: "Text", optionBased: false, variationCapable: true, example: "Model code" },
  { type: "LONG_TEXT", label: "Textarea", description: "Multi-line text", group: "Text", optionBased: false, variationCapable: false, example: "Care instructions" },
  { type: "NUMBER", label: "Number", description: "Whole numbers", group: "Numbers", optionBased: false, variationCapable: true, example: "Pack count" },
  { type: "DECIMAL", label: "Decimal", description: "Numbers with decimals", group: "Numbers", optionBased: false, variationCapable: true, example: "Screen size" },
  { type: "MEASUREMENT", label: "Measurement", description: "A number with a unit", group: "Numbers", optionBased: false, variationCapable: true, example: "Weight (kg)" },
  { type: "RANGE", label: "Range", description: "A from–to pair", group: "Numbers", optionBased: false, variationCapable: false, example: "Operating temp" },
  { type: "SELECT", label: "Dropdown", description: "Pick one option", group: "Choice", optionBased: true, variationCapable: true, example: "Size" },
  { type: "RADIO", label: "Radio", description: "Pick one, all visible", group: "Choice", optionBased: true, variationCapable: true, example: "Fit" },
  { type: "MULTI_SELECT", label: "Multi-select", description: "Pick several options", group: "Choice", optionBased: true, variationCapable: false, example: "Features" },
  { type: "COLOR", label: "Color", description: "Named colors with a color picker", group: "Choice", optionBased: true, variationCapable: true, example: "Color" },
  { type: "SWATCH", label: "Image swatch", description: "Options shown as images", group: "Choice", optionBased: true, variationCapable: true, example: "Pattern" },
  { type: "CHECKBOX", label: "Checkbox", description: "A yes / no switch", group: "Other", optionBased: false, variationCapable: false, example: "Waterproof" },
  { type: "DATE", label: "Date", description: "A calendar date", group: "Other", optionBased: false, variationCapable: false, example: "Manufactured on" },
  { type: "FILE", label: "File / image", description: "An uploaded image or file link", group: "Other", optionBased: false, variationCapable: false, example: "Spec sheet" },
];

export const INPUT_TYPE_BY_KEY: Record<AttributeInputType, InputTypeMeta> =
  Object.fromEntries(INPUT_TYPES.map((t) => [t.type, t])) as Record<
    AttributeInputType,
    InputTypeMeta
  >;

export const isOptionType = (t: AttributeInputType) =>
  INPUT_TYPE_BY_KEY[t].optionBased;
export const isVariationCapable = (t: AttributeInputType) =>
  INPUT_TYPE_BY_KEY[t].variationCapable;
export const isSingleOptionType = (t: AttributeInputType) =>
  isOptionType(t) && t !== "MULTI_SELECT";

// ---------------------------------------------------------------------------
// Value identity (must mirror the backend so client-side duplicate checks
// agree with the server's combinationKey)
// ---------------------------------------------------------------------------

export function normalizeKey(raw: string): string {
  return String(raw ?? "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function slugify(raw: string): string {
  return normalizeKey(raw)
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/(^-|-$)/g, "");
}

/** A value a variation holds for one variation attribute. */
export interface VariationValue {
  attributeId: string;
  optionId?: string;
  /** free-value attributes: string | number | { value, unit } */
  value?: unknown;
}

export interface MeasurementValue {
  value: number | null;
  unit: string;
}

/** Display text for a free-value (non-option) variation value. */
export function formatFreeValue(def: AttributeDef, value: unknown): string {
  if (value === undefined || value === null || value === "") return "";
  if (def.inputType === "MEASUREMENT") {
    const m = value as MeasurementValue;
    if (m.value === null || m.value === undefined) return "";
    return `${m.value} ${m.unit ?? ""}`.trim();
  }
  if (typeof value === "object") return "";
  return String(value);
}

/** Canonical identity of one value; "" when the value is incomplete. */
export function valueKeyOf(def: AttributeDef, v: VariationValue | undefined): string {
  if (!v) return "";
  if (isOptionType(def.inputType)) return v.optionId ?? "";
  switch (def.inputType) {
    case "SHORT_TEXT": {
      const s = typeof v.value === "string" ? normalizeKey(v.value) : "";
      return s;
    }
    case "NUMBER":
    case "DECIMAL": {
      if (v.value === "" || v.value === null || v.value === undefined) return "";
      const n = Number(v.value);
      return Number.isFinite(n) ? String(n) : "";
    }
    case "MEASUREMENT": {
      const m = v.value as MeasurementValue | undefined;
      if (!m || m.value === null || m.value === undefined || !m.unit) return "";
      const n = Number(m.value);
      return Number.isFinite(n) ? `${n}|${normalizeKey(m.unit)}` : "";
    }
    default:
      return "";
  }
}

/** Same format as the backend's buildCombinationKey. Null if any value is incomplete. */
export function combinationKeyOf(
  variationDefs: AttributeDef[],
  values: VariationValue[] | undefined,
): string | null {
  if (variationDefs.length === 0) return null;
  const parts: { attributeId: string; valueKey: string }[] = [];
  for (const def of variationDefs) {
    const v = (values ?? []).find((x) => x.attributeId === def.id);
    const valueKey = valueKeyOf(def, v);
    if (!valueKey) return null;
    parts.push({ attributeId: def.id, valueKey });
  }
  return parts
    .sort((a, b) => (a.attributeId < b.attributeId ? -1 : a.attributeId > b.attributeId ? 1 : 0))
    .map((p) => `${p.attributeId}:${p.valueKey}`)
    .join("|");
}

/** "Red / XL" label for a variation (attribute order = def order). */
export function variantLabelOf(
  variationDefs: AttributeDef[],
  values: VariationValue[] | undefined,
): string {
  return variationDefs
    .map((def) => {
      const v = (values ?? []).find((x) => x.attributeId === def.id);
      if (!v) return "";
      if (isOptionType(def.inputType)) {
        return def.options.find((o) => o.id === v.optionId)?.label ?? "";
      }
      return formatFreeValue(def, v.value);
    })
    .filter(Boolean)
    .join(" / ");
}

// ---------------------------------------------------------------------------
// Combination generation (explicit, bounded)
// ---------------------------------------------------------------------------

/** Hard ceiling so a stray selection can never explode into thousands of rows. */
export const MAX_GENERATED_COMBINATIONS = 200;

/** The set of values the admin picked for each variation attribute. */
export type ValuePool = Record<string, VariationValue[]>;

export function countCombinations(
  variationDefs: AttributeDef[],
  pool: ValuePool,
): number {
  if (variationDefs.length === 0) return 0;
  let total = 1;
  for (const def of variationDefs) {
    const n = (pool[def.id] ?? []).length;
    if (n === 0) return 0;
    total *= n;
    if (total > 1_000_000) return total; // no need to be exact beyond this
  }
  return total;
}

/** Cartesian product of the pool, as lists of VariationValue (one per attribute). */
export function generateCombinations(
  variationDefs: AttributeDef[],
  pool: ValuePool,
): VariationValue[][] {
  if (countCombinations(variationDefs, pool) === 0) return [];
  let acc: VariationValue[][] = [[]];
  for (const def of variationDefs) {
    const next: VariationValue[][] = [];
    for (const partial of acc) {
      for (const val of pool[def.id] ?? []) {
        next.push([...partial, { ...val, attributeId: def.id }]);
      }
    }
    acc = next;
    if (acc.length > MAX_GENERATED_COMBINATIONS * 10) break; // guarded by caller
  }
  return acc;
}

/** Adds a value to a pool, ignoring incomplete values and duplicates. */
export function addToPool(
  def: AttributeDef,
  pool: ValuePool,
  value: VariationValue,
): { pool: ValuePool; added: boolean; reason?: string } {
  const key = valueKeyOf(def, value);
  if (!key) return { pool, added: false, reason: "Enter a complete value first." };
  const current = pool[def.id] ?? [];
  if (current.some((v) => valueKeyOf(def, v) === key)) {
    return { pool, added: false, reason: "That value is already selected." };
  }
  return {
    pool: { ...pool, [def.id]: [...current, { ...value, attributeId: def.id }] },
    added: true,
  };
}

// ---------------------------------------------------------------------------
// Product-level attribute selection
// ---------------------------------------------------------------------------

/** What the product form keeps per selected attribute. */
export interface SelectedAttribute {
  attributeId: string;
  /** option-based specification values */
  optionIds?: string[];
  /** every other specification value */
  value?: unknown;
}

export function isEmptySpecValue(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "object") {
    const o = value as Record<string, unknown>;
    if ("value" in o) return o.value === undefined || o.value === null || o.value === "";
    if ("from" in o || "to" in o) {
      const blank = (x: unknown) => x === undefined || x === null || x === "";
      return blank(o.from) && blank(o.to);
    }
  }
  return false;
}

/** Light client-side checks that mirror the backend's required rules. */
export function validateSelection(
  selected: SelectedAttribute[],
  defs: Map<string, AttributeDef>,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const sel of selected) {
    const def = defs.get(sel.attributeId);
    if (!def || def.usage !== "SPECIFICATION") continue;
    if (isOptionType(def.inputType)) {
      const n = sel.optionIds?.length ?? 0;
      if (n === 0 && def.isRequired) errors[def.id] = `${def.name} is required.`;
      if (n > 0 && def.config.minSelections && n < def.config.minSelections) {
        errors[def.id] = `Choose at least ${def.config.minSelections}.`;
      }
      if (n > 0 && def.config.maxSelections && n > def.config.maxSelections) {
        errors[def.id] = `Choose at most ${def.config.maxSelections}.`;
      }
    } else if (def.inputType !== "CHECKBOX") {
      if (isEmptySpecValue(sel.value)) {
        if (def.isRequired) errors[def.id] = `${def.name} is required.`;
        continue;
      }
      const c = def.config;
      const num = (x: unknown) => Number(x);
      if (def.inputType === "NUMBER" || def.inputType === "DECIMAL") {
        const n = num(sel.value);
        if (!Number.isFinite(n)) errors[def.id] = "Enter a valid number.";
        else if (c.min !== undefined && n < c.min) errors[def.id] = `Must be at least ${c.min}.`;
        else if (c.max !== undefined && n > c.max) errors[def.id] = `Must be at most ${c.max}.`;
      }
      if (def.inputType === "SHORT_TEXT" || def.inputType === "LONG_TEXT") {
        const s = String(sel.value);
        if (c.minLength && s.trim().length < c.minLength) errors[def.id] = `At least ${c.minLength} characters.`;
        if (c.maxLength && s.length > c.maxLength) errors[def.id] = `At most ${c.maxLength} characters.`;
      }
      if (def.inputType === "RANGE") {
        const r = sel.value as { from?: unknown; to?: unknown };
        if (isEmptySpecValue({ from: r?.from }) || isEmptySpecValue({ to: r?.to })) {
          errors[def.id] = "Enter both a minimum and a maximum.";
        } else if (num(r.from) > num(r.to)) {
          errors[def.id] = "The first value cannot exceed the second.";
        }
      }
    }
  }
  return errors;
}

/** Default selection entry for a freshly added attribute (applies defaultValue). */
export function initialSelection(def: AttributeDef): SelectedAttribute {
  if (def.usage === "VARIATION") return { attributeId: def.id };
  if (isOptionType(def.inputType)) {
    const raw = def.defaultValue;
    const keys = Array.isArray(raw) ? raw.map(String) : raw ? [String(raw)] : [];
    const optionIds = def.options
      .filter((o) => o.isActive && keys.includes(o.value))
      .map((o) => o.id);
    return { attributeId: def.id, optionIds };
  }
  if (def.inputType === "CHECKBOX") {
    return { attributeId: def.id, value: def.defaultValue === true };
  }
  return {
    attributeId: def.id,
    value:
      def.defaultValue !== undefined && def.defaultValue !== null
        ? def.defaultValue
        : undefined,
  };
}

/**
 * Rebuilds the editable value of a free-value variation attribute from the
 * text the server stored (`customValue`, e.g. "128", "5 kg").
 */
export function valueFromCustom(def: AttributeDef, customValue: string | null | undefined): unknown {
  if (customValue === null || customValue === undefined) return undefined;
  switch (def.inputType) {
    case "NUMBER":
    case "DECIMAL": {
      const n = Number(customValue);
      return Number.isFinite(n) ? n : undefined;
    }
    case "MEASUREMENT": {
      const m = /^(-?\d+(?:\.\d+)?)\s+(.+)$/.exec(customValue.trim());
      return m ? ({ value: Number(m[1]), unit: m[2] } satisfies MeasurementValue) : undefined;
    }
    default:
      return customValue;
  }
}

/** Active options, plus any inactive option that is currently selected. */
export function selectableOptions(def: AttributeDef, selectedIds: string[] = []): AttributeOption[] {
  return def.options.filter((o) => o.isActive || selectedIds.includes(o.id));
}
