"use client";

import { useEffect, useState } from "react";
import { Button, Input, Select } from "antd";
import { PlusOutlined, SearchOutlined } from "@ant-design/icons";
import Link from "next/link";
import { useAttributeCategories } from "@/hooks/useAttributes";
import { INPUT_TYPES } from "@/lib/attributeEngine";

export interface AttributeFilterState {
  search?: string;
  usage?: "VARIATION" | "SPECIFICATION";
  inputType?: string;
  attributeCategoryId?: string;
  isActive?: boolean;
}

interface Props {
  value: AttributeFilterState;
  onChange: (next: AttributeFilterState) => void;
}

const AttributeFilters = ({ value, onChange }: Props) => {
  const [text, setText] = useState(value.search ?? "");
  const { data: groupsRes } = useAttributeCategories({ limit: 200 });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const groups: any[] = groupsRes?.data?.data ?? groupsRes?.data ?? [];

  // debounce the free-text search
  useEffect(() => {
    const t = setTimeout(() => {
      if ((value.search ?? "") !== text.trim()) {
        onChange({ ...value, search: text.trim() || undefined });
      }
    }, 350);
    return () => clearTimeout(t);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="flex flex-1 flex-wrap gap-3">
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Search name or code…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full sm:w-64"
        />
        <Select
          allowClear
          placeholder="Usage"
          className="w-40"
          value={value.usage}
          onChange={(v) => onChange({ ...value, usage: v })}
          options={[
            { label: "Variation", value: "VARIATION" },
            { label: "Specification", value: "SPECIFICATION" },
          ]}
        />
        <Select
          allowClear
          placeholder="Input type"
          className="w-44"
          value={value.inputType}
          onChange={(v) => onChange({ ...value, inputType: v })}
          options={INPUT_TYPES.map((t) => ({ label: t.label, value: t.type }))}
        />
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="Group"
          className="w-44"
          value={value.attributeCategoryId}
          onChange={(v) => onChange({ ...value, attributeCategoryId: v })}
          options={groups.map((g) => ({ label: g.name, value: g.id }))}
        />
        <Select
          allowClear
          placeholder="Status"
          className="w-32"
          value={value.isActive}
          onChange={(v) => onChange({ ...value, isActive: v })}
          options={[
            { label: "Active", value: true },
            { label: "Inactive", value: false },
          ]}
        />
      </div>
      <Link href="/admin/products/attributes/create">
        <Button className="mb-0!" type="primary" icon={<PlusOutlined />}>
          Add attribute
        </Button>
      </Link>
    </div>
  );
};

export default AttributeFilters;
