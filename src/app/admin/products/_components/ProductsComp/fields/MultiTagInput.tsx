"use client";

import { Select } from "antd";

interface MultiTagInputProps {
  value?: string[];
  onChange?: (tags: string[]) => void;
  placeholder?: string;
}

const MAX_TAGS = 30; // same ceiling the API enforces

// Trim, drop empties, and ignore case-insensitive duplicates (first spelling wins). Applied to
// everything that reaches the field, including text pasted as "a, b, c" (split on commas below).
export function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    const t = String(raw).trim();
    const k = t.toLowerCase();
    if (!t || seen.has(k)) continue;
    seen.add(k);
    out.push(t);
  }
  return out.slice(0, MAX_TAGS);
}

export default function MultiTagInput({
  value = [],
  onChange,
  placeholder,
}: MultiTagInputProps) {
  return (
    <Select
      mode="tags"
      className="w-full"
      placeholder={placeholder || "Add tags..."}
      value={value}
      onChange={(next: string[]) => onChange?.(normalizeTags(next))}
      tokenSeparators={[","]}
      options={[]}
    />
  );
}
