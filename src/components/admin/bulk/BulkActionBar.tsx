"use client";

import { Button, Dropdown } from "antd";
import type { MenuProps } from "antd";
import { DownOutlined } from "@ant-design/icons";

interface BulkActionBarProps {
  selectedCount: number;
  /** From describeScope(): states exactly what is (and is not) selected. */
  scopeText: string;
  actions: NonNullable<MenuProps["items"]>;
  onClear: () => void;
  noun: string;
}

// Appears only while something is selected. role="region" + aria-live so screen
// readers hear the count change; every control is a real button (keyboard focusable).
export default function BulkActionBar({ selectedCount, scopeText, actions, onClear, noun }: BulkActionBarProps) {
  if (selectedCount === 0) return null;
  return (
    <div
      role="region"
      aria-label={`Bulk actions for selected ${noun}s`}
      className="mb-3 flex flex-col gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
    >
      <p aria-live="polite" className="text-sm text-text-secondary">
        <span className="font-semibold">{selectedCount} selected.</span>{" "}
        <span className="text-text-secondary/80">{scopeText}</span>
      </p>
      <div className="flex shrink-0 items-center gap-2">
        <Dropdown menu={{ items: actions }} trigger={["click"]} disabled={actions.length === 0}>
          <Button type="primary">
            Bulk actions <DownOutlined />
          </Button>
        </Dropdown>
        <Button onClick={onClear}>Clear selection</Button>
      </div>
    </div>
  );
}
