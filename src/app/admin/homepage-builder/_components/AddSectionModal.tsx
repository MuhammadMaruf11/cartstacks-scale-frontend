"use client";

import { useState } from "react";
import { Modal, Select } from "antd";
import {
  SECTION_DEFS,
  SECTION_TYPES,
} from "@/components/Home/layout/registry";
import type {
  HomeSectionInstance,
  HomeSectionType,
} from "@/components/Home/layout/types";
import type { LegacyProductSection } from "@/services/homeLayoutAdminService";

// "after:<id>" | "start" | "end"
export type InsertPosition = string;

export default function AddSectionModal({
  open,
  sections,
  defaultAfterId,
  onCancel,
  onAdd,
  importable = [],
  onImport,
}: {
  open: boolean;
  sections: HomeSectionInstance[];
  defaultAfterId: string | null;
  onCancel: () => void;
  onAdd: (type: HomeSectionType, position: InsertPosition) => void;
  /** Product Sections created in Settings that are not in this layout yet. */
  importable?: LegacyProductSection[];
  onImport?: (section: LegacyProductSection, position: InsertPosition) => void;
}) {
  const [type, setType] = useState<HomeSectionType | null>(null);
  const [position, setPosition] = useState<InsertPosition>(
    defaultAfterId ? `after:${defaultAfterId}` : "end",
  );

  const existing = new Set(sections.map((s) => s.type));

  return (
    <Modal
      open={open}
      title="Add a section"
      okText="Add section"
      okButtonProps={{ disabled: !type }}
      onCancel={onCancel}
      onOk={() => type && onAdd(type, position)}
      width={640}
      destroyOnHidden
      afterOpenChange={(o) => {
        if (o) {
          setType(null);
          setPosition(defaultAfterId ? `after:${defaultAfterId}` : "end");
        }
      }}
    >
      <div className="grid max-h-[50vh] grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
        {SECTION_TYPES.map((t) => {
          const def = SECTION_DEFS[t];
          const blocked = !def.allowMultiple && existing.has(t);
          const active = type === t;
          return (
            <button
              key={t}
              type="button"
              disabled={blocked}
              onClick={() => setType(t)}
              className={`rounded-lg border p-3 text-left transition ${
                active
                  ? "border-primary bg-primary/5"
                  : "border-border-subtle hover:border-border-subtle"
              } ${blocked ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
            >
              <div className="text-sm font-semibold text-text-secondary">{def.label}</div>
              <div className="mt-0.5 text-xs text-text-secondary/70">{def.description}</div>
              {blocked && (
                <div className="mt-1 text-xs text-badge-flash">
                  Already on the page. {def.multipleNote}
                </div>
              )}
            </button>
          );
        })}
      </div>
      {importable.length > 0 && (
        <div className="mt-4 rounded-lg border border-border-subtle p-3">
          <div className="text-sm font-semibold text-text-secondary">
            Existing Product Sections not on the Homepage yet ({importable.length})
          </div>
          <p className="mb-2 text-xs text-text-secondary/70">
            Created in Settings → Product Sections. Once a Homepage layout exists, the builder is the only place that decides
            what appears, so import them here to show them.
          </p>
          <ul className="max-h-40 space-y-1 overflow-y-auto">
            {importable.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-2 text-sm">
                <span className="min-w-0 truncate">
                  {l.title || "Untitled"} <span className="text-xs text-text-secondary/60">({l.filterType}{l.status === "inactive" ? ", inactive" : ""})</span>
                </span>
                <button type="button" className="shrink-0 rounded border border-primary px-2 py-0.5 text-xs text-primary hover:bg-primary/5" onClick={() => onImport?.(l, position)}>
                  Add to Homepage
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-4">
        <div className="mb-1 text-sm font-medium">Position</div>
        <Select
          className="w-full"
          value={position}
          onChange={setPosition}
          options={[
            { value: "start", label: "At the top (below the header)" },
            { value: "end", label: "At the bottom (above the footer)" },
            ...sections.map((s, i) => ({
              value: `after:${s.id}`,
              label: `After #${i + 1} ${SECTION_DEFS[s.type].label}${
                s.settings.title ? ` — ${String(s.settings.title)}` : ""
              }`,
            })),
          ]}
        />
      </div>
    </Modal>
  );
}
