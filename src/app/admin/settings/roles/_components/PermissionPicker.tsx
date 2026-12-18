"use client";

import { useMemo, useState } from "react";
import { Input, Checkbox, Collapse, Tooltip, Empty } from "antd";
import { BiInfoCircle } from "react-icons/bi";
import type { RbacPermission } from "@/services/rbacService";

interface Props {
  allPermissions: RbacPermission[];
  selectedIds: Set<string>;
  onChange: (next: Set<string>) => void;
  disabled?: boolean;
}

// PERMISSION UI (section 10) — grouped by module, not hundreds of raw
// checkboxes in a flat list. Module expand/collapse, search, select
// all/clear all per module, clear all, selected count, and a description
// tooltip per permission.
export default function PermissionPicker({
  allPermissions,
  selectedIds,
  onChange,
  disabled,
}: Props) {
  const [search, setSearch] = useState("");

  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? allPermissions.filter(
          (p) =>
            p.key.toLowerCase().includes(q) ||
            p.action.toLowerCase().includes(q) ||
            (p.description ?? "").toLowerCase().includes(q),
        )
      : allPermissions;

    const byModule = new Map<string, RbacPermission[]>();
    for (const p of filtered) {
      const list = byModule.get(p.module) ?? [];
      list.push(p);
      byModule.set(p.module, list);
    }
    return Array.from(byModule.entries());
  }, [allPermissions, search]);

  function toggleOne(id: string, checked: boolean) {
    const next = new Set(selectedIds);
    if (checked) next.add(id);
    else next.delete(id);
    onChange(next);
  }

  function toggleModule(modulePermissions: RbacPermission[], checked: boolean) {
    const next = new Set(selectedIds);
    for (const p of modulePermissions) {
      if (checked) next.add(p.id);
      else next.delete(p.id);
    }
    onChange(next);
  }

  function clearAll() {
    onChange(new Set());
  }

  const actionLabel = (action: string) =>
    action
      .replace(/_/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <Input.Search
          allowClear
          placeholder="Search permissions..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs"
          disabled={disabled}
        />
        <div className="flex items-center gap-3 text-sm text-text-secondary/70">
          <span>{selectedIds.size} selected</span>
          <button
            type="button"
            onClick={clearAll}
            disabled={disabled}
            className="text-badge-discount hover:underline disabled:opacity-50"
          >
            Clear all
          </button>
        </div>
      </div>

      {grouped.length === 0 ? (
        <Empty description="No permissions match your search" />
      ) : (
        <Collapse
          defaultActiveKey={grouped.map(([mod]) => mod)}
          items={grouped.map(([mod, perms]) => {
            const allSelected = perms.every((p) => selectedIds.has(p.id));
            const someSelected = perms.some((p) => selectedIds.has(p.id));
            return {
              key: mod,
              label: (
                <div className="flex items-center justify-between w-full pr-2">
                  <span className="font-semibold text-text-secondary">{mod}</span>
                  <span className="text-xs text-text-muted">
                    {perms.filter((p) => selectedIds.has(p.id)).length}/{perms.length}
                  </span>
                </div>
              ),
              children: (
                <div className="flex flex-col gap-2">
                  <div className="flex gap-4 pb-2 border-b border-border-subtle text-xs">
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleModule(perms, true);
                      }}
                      className="text-primary hover:underline disabled:opacity-50"
                    >
                      Select all
                    </button>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleModule(perms, false);
                      }}
                      className="text-text-secondary/70 hover:underline disabled:opacity-50"
                    >
                      Clear module
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-2">
                    {perms.map((p) => (
                      <div key={p.id} className="flex items-center gap-1.5">
                        <Checkbox
                          checked={selectedIds.has(p.id)}
                          disabled={disabled || !p.isActive}
                          onChange={(e) => toggleOne(p.id, e.target.checked)}
                        >
                          <span className={!p.isActive ? "text-text-muted line-through" : ""}>
                            {actionLabel(p.action)}
                          </span>
                        </Checkbox>
                        {p.description && (
                          <Tooltip title={p.description}>
                            <BiInfoCircle className="text-text-muted hover:text-text-secondary/70 cursor-help" />
                          </Tooltip>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ),
              extra: (
                <Checkbox
                  checked={allSelected}
                  indeterminate={someSelected && !allSelected}
                  disabled={disabled}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => toggleModule(perms, e.target.checked)}
                />
              ),
            };
          })}
        />
      )}
    </div>
  );
}
