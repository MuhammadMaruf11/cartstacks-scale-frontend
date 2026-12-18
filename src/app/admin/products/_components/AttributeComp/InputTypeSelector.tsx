"use client";

import { CheckCircleFilled } from "@ant-design/icons";
import {
  AttributeInputType,
  INPUT_TYPES,
  InputTypeGroup,
} from "@/lib/attributeEngine";

interface InputTypeSelectorProps {
  value?: AttributeInputType;
  onChange?: (type: AttributeInputType) => void;
  disabled?: boolean;
}

const GROUPS: InputTypeGroup[] = ["Text", "Numbers", "Choice", "Other"];

// Visual input-type picker: click a card to select it; the builder then shows
// only the settings that apply to that type.
export default function InputTypeSelector({
  value,
  onChange,
  disabled,
}: InputTypeSelectorProps) {
  return (
    <div className="space-y-4" role="radiogroup" aria-label="Input type">
      {GROUPS.map((group) => (
        <div key={group}>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-secondary/70">
            {group}
          </p>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {INPUT_TYPES.filter((t) => t.group === group).map((t) => {
              const selected = value === t.type;
              return (
                <button
                  key={t.type}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={disabled}
                  onClick={() => onChange?.(t.type)}
                  className={`relative rounded-lg border p-3 text-left transition ${
                    selected
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "border-border-subtle bg-white hover:border-border-subtle hover:bg-surface-bg"
                  } ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
                >
                  {selected && (
                    <CheckCircleFilled className="absolute right-2 top-2 text-primary" />
                  )}
                  <span className="block text-sm font-semibold text-text-secondary">
                    {t.label}
                  </span>
                  <span className="mt-0.5 block text-xs text-text-secondary/70">
                    {t.description}
                  </span>
                  <span className="mt-1 block text-[11px] text-text-muted">
                    e.g. {t.example}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
