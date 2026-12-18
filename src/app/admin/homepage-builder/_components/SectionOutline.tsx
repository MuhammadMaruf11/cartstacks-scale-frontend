"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Input, Tooltip } from "antd";
import {
  MdArrowDownward,
  MdArrowUpward,
  MdContentCopy,
  MdDeleteOutline,
  MdDragIndicator,
  MdEdit,
  MdVisibility,
  MdVisibilityOff,
} from "react-icons/md";
import { SECTION_DEFS } from "@/components/Home/layout/registry";
import type { HomeSectionInstance } from "@/components/Home/layout/types";

// Ordered list of every editable section. Works even for very long pages
// where dragging inside the preview would be tedious: drag rows, or use the
// explicit up / down buttons. Header and Footer are intentionally absent —
// they are fixed.
// One short line that says WHAT this section is and WHERE its products come from.
function describe(s: HomeSectionInstance): string {
  const c = s.settings;
  const picked = Array.isArray(c.products) ? c.products.length : 0;
  const parts: string[] = [];
  if (s.type === "product-section") {
    const src: Record<string, string> = {
      "new-collection": "New arrivals",
      featured: "Featured",
      "best-selling": "Best selling",
      accessories: "Accessories",
      category: "Category",
      selected: "Hand-picked",
    };
    parts.push(src[String(c.source)] ?? String(c.source ?? ""));
  }
  if (picked > 0) parts.push(`${picked} product${picked === 1 ? "" : "s"} picked`);
  else if (["seasonal-collection", "daily-deals"].includes(s.type) && c.source !== "flash-sale") parts.push("no products yet");
  if (c.source === "flash-sale") parts.push("active flash sale");
  if (s.type === "trending" && c.source !== "selected") parts.push("automatic (recent sales)");
  if (s.type === "top-rated" && picked === 0) parts.push("automatic (customer reviews)");
  if (c.startAt || c.endAt) parts.push("scheduled");
  return parts.filter(Boolean).join(" · ");
}

export default function SectionOutline({
  sections,
  selectedId,
  onSelect,
  onMove,
  onMoveTo,
  onToggle,
  onEdit,
  onDuplicate,
  onDelete,
}: {
  sections: HomeSectionInstance[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onMove: (id: string, dir: -1 | 1) => void;
  onMoveTo: (id: string, targetId: string, position: "before" | "after") => void;
  onToggle: (id: string) => void;
  onEdit: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const dragId = useRef<string | null>(null);
  const [q, setQ] = useState("");
  const rowRefs = useRef(new Map<string, HTMLLIElement>());
  const term = q.trim().toLowerCase();
  const visible = useMemo(
    () =>
      sections
        .map((s, i) => ({ s, i }))
        .filter(({ s }) =>
          !term
            ? true
            : `${SECTION_DEFS[s.type].label} ${String(s.settings.title ?? "")} ${String(s.settings.subtitle ?? "")} ${describe(s)}`
                .toLowerCase()
                .includes(term),
        ),
    [sections, term],
  );
  // a newly added / selected section is always scrolled into view in the list
  useEffect(() => {
    if (selectedId) rowRefs.current.get(selectedId)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selectedId, sections.length]);
  const [over, setOver] = useState<{ id: string; pos: "before" | "after" } | null>(null);

  return (
    <ol className="space-y-1">
      {sections.length > 5 && (
        <li>
          <Input allowClear size="small" placeholder="Find a section by name, type or source…" value={q} onChange={(e) => setQ(e.target.value)} />
        </li>
      )}
      <li className="rounded-md bg-surface-muted px-3 py-1.5 text-xs font-semibold text-text-secondary/70">
        Header (fixed)
      </li>
      {term && visible.length === 0 && (
        <li className="rounded-md border border-dashed border-border-subtle p-3 text-center text-xs text-text-secondary/70">
          No section matches “{q}”.
        </li>
      )}
      {visible.map(({ s, i }) => {
        const def = SECTION_DEFS[s.type];
        const selected = s.id === selectedId;
        const marker = over?.id === s.id ? over.pos : null;
        return (
          <li
            key={s.id}
            ref={(el) => {
              if (el) rowRefs.current.set(s.id, el);
              else rowRefs.current.delete(s.id);
            }}
            draggable={!term}
            onDragStart={(e) => {
              dragId.current = s.id;
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", s.id);
            }}
            onDragOver={(e) => {
              if (!dragId.current || dragId.current === s.id) return;
              e.preventDefault();
              const r = e.currentTarget.getBoundingClientRect();
              setOver({ id: s.id, pos: e.clientY < r.top + r.height / 2 ? "before" : "after" });
            }}
            onDragLeave={() => setOver((o) => (o?.id === s.id ? null : o))}
            onDrop={(e) => {
              e.preventDefault();
              if (dragId.current && over) onMoveTo(dragId.current, over.id, over.pos);
              dragId.current = null;
              setOver(null);
            }}
            onDragEnd={() => {
              dragId.current = null;
              setOver(null);
            }}
            className={`group relative flex items-center gap-1 rounded-md border px-1.5 py-1.5 text-sm ${
              selected ? "border-primary bg-primary/5" : "border-border-subtle bg-white"
            } ${s.enabled ? "" : "opacity-60"} ${
              marker === "before"
                ? "before:absolute before:-top-1 before:left-0 before:right-0 before:h-0.5 before:bg-primary"
                : marker === "after"
                  ? "after:absolute after:-bottom-1 after:left-0 after:right-0 after:h-0.5 after:bg-primary"
                  : ""
            }`}
          >
            <span className="cursor-grab text-lg text-text-muted" title="Drag to reorder">
              <MdDragIndicator />
            </span>
            <button
              type="button"
              onClick={() => onSelect(s.id)}
              className="min-w-0 flex-1 text-left"
            >
              <div className="truncate font-medium text-text-secondary">
                {i + 1}. {String(s.settings.title ?? "").trim() || def.label}
                {!s.enabled && <span className="ml-1 text-xs font-normal text-badge-flash">(hidden)</span>}
              </div>
              <div className="truncate text-xs text-text-secondary/70">
                {def.label}
                {describe(s) ? ` · ${describe(s)}` : ""}
              </div>
            </button>
            <Tooltip title={s.enabled ? "Hide section" : "Show section"}>
              <button
                type="button"
                onClick={() => onToggle(s.id)}
                className="rounded p-0.5 text-base text-text-secondary/80 hover:bg-surface-muted"
                aria-label={s.enabled ? "Hide section" : "Show section"}
              >
                {s.enabled ? <MdVisibility /> : <MdVisibilityOff />}
              </button>
            </Tooltip>
            <button
              type="button"
              onClick={() => onEdit(s.id)}
              className="rounded p-0.5 text-base text-text-secondary/80 hover:bg-surface-muted"
              aria-label="Edit settings"
              title="Edit settings"
            >
              <MdEdit />
            </button>
            {def.allowMultiple && (
              <button
                type="button"
                onClick={() => onDuplicate(s.id)}
                className="rounded p-0.5 text-base text-text-secondary/80 hover:bg-surface-muted"
                aria-label="Duplicate section"
                title="Duplicate section"
              >
                <MdContentCopy />
              </button>
            )}
            <button
              type="button"
              onClick={() => onDelete(s.id)}
              className="rounded p-0.5 text-base text-text-secondary/80 hover:bg-surface-muted hover:text-badge-discount"
              aria-label="Remove section"
              title="Remove section"
            >
              <MdDeleteOutline />
            </button>
            <button
              type="button"
              disabled={i === 0}
              onClick={() => onMove(s.id, -1)}
              className="rounded p-0.5 text-base text-text-secondary/80 hover:bg-surface-muted disabled:opacity-30"
              aria-label="Move up"
            >
              <MdArrowUpward />
            </button>
            <button
              type="button"
              disabled={i === sections.length - 1}
              onClick={() => onMove(s.id, 1)}
              className="rounded p-0.5 text-base text-text-secondary/80 hover:bg-surface-muted disabled:opacity-30"
              aria-label="Move down"
            >
              <MdArrowDownward />
            </button>
          </li>
        );
      })}
      {sections.length === 0 && (
        <li className="rounded-md border border-dashed border-border-subtle p-4 text-center text-xs text-text-secondary/70">
          No sections yet. Use “Add section”.
        </li>
      )}
      <li className="rounded-md bg-surface-muted px-3 py-1.5 text-xs font-semibold text-text-secondary/70">
        Footer (fixed)
      </li>
    </ol>
  );
}
