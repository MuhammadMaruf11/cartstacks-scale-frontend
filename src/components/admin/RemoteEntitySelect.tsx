/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useMemo, useState } from "react";
import { Select } from "antd";
import { useQuery } from "@tanstack/react-query";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

type Kind = "brand" | "store";
export interface EntityOption {
  value: string;
  label: string;
}

interface Props {
  kind: Kind;
  /** a single id, or an array of ids in multiple mode */
  value?: string | string[] | null;
  onChange?: (value: any) => void;
  multiple?: boolean;
  /** only brands carried by ALL of these shops (brand pickers) */
  storeIds?: string[];
  /** only active entities are offered (an already-selected hidden one still shows its label) */
  activeOnly?: boolean;
  /** options to show even before they appear in a search result (e.g. just created) */
  extraOptions?: EntityOption[];
  placeholder?: string;
  disabled?: boolean;
  allowClear?: boolean;
  className?: string;
  "aria-label"?: string;
}

const PAGE = 30;

const labelFor = (kind: Kind, e: any) =>
  e.isActive === false ? `${e.name} (${kind === "brand" ? "inactive" : "hidden"})` : String(e.name);

const rows = (res: any): any[] => {
  const body = res?.data ?? res;
  const payload = body?.data ?? body;
  return payload?.data ?? [];
};

/**
 * Server-searched Brand / Shop picker. It never loads "all" entities, so it
 * keeps working for any number of brands or shops (the old pickers silently
 * truncated at the first 100/200). Labels of already-selected values that are
 * not in the current result page are resolved with a small `?ids=` lookup.
 */
export default function RemoteEntitySelect({
  kind,
  value,
  onChange,
  multiple,
  storeIds,
  activeOnly,
  extraOptions,
  placeholder,
  disabled,
  allowClear = true,
  className,
  ...rest
}: Props) {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  // labels learned from user picks (no need to refetch what was just chosen)
  const [picked, setPicked] = useState<Record<string, string>>({});

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const url = kind === "brand" ? endpoints.brands.list : endpoints.stores.list;
  const scope = (storeIds ?? []).slice().sort().join(",");

  const list = useQuery({
    queryKey: ["entity-select", kind, "list", debounced, scope, !!activeOnly],
    queryFn: async () =>
      rows(
        await clientApi.get(url, {
          params: {
            limit: PAGE,
            sortBy: "name",
            search: debounced || undefined,
            ...(activeOnly ? { isActive: true } : {}),
            ...(kind === "brand" && scope ? { storeIds: scope } : {}),
          },
        }),
      ),
    staleTime: 15_000,
  });

  const selectedIds: string[] = useMemo(
    () => (Array.isArray(value) ? value : value ? [value] : []),
    [value],
  );

  const known = useMemo(() => {
    const m: Record<string, string> = { ...picked };
    (extraOptions ?? []).forEach((o) => (m[o.value] = o.label));
    (list.data ?? []).forEach((e: any) => (m[e.id] = labelFor(kind, e)));
    return m;
  }, [kind, picked, extraOptions, list.data]);

  const missing = selectedIds.filter((id) => !known[id]);
  const missingKey = missing.slice().sort().join(",");
  const resolved = useQuery({
    queryKey: ["entity-select", kind, "ids", missingKey],
    queryFn: async () =>
      rows(await clientApi.get(url, { params: { ids: missingKey, limit: 200 } })),
    enabled: missing.length > 0,
    staleTime: 60_000,
  });

  const options: EntityOption[] = useMemo(() => {
    const seen = new Set<string>();
    const out: EntityOption[] = [];
    const push = (value: string, label: string) => {
      if (!seen.has(value)) {
        seen.add(value);
        out.push({ value, label });
      }
    };
    selectedIds.forEach((id) => known[id] && push(id, known[id]));
    (resolved.data ?? []).forEach((e: any) => push(e.id, labelFor(kind, e)));
    (extraOptions ?? []).forEach((o) => push(o.value, o.label));
    (list.data ?? []).forEach((e: any) => push(e.id, labelFor(kind, e)));
    return out;
  }, [kind, selectedIds, known, resolved.data, extraOptions, list.data]);

  return (
    <Select
      {...rest}
      mode={multiple ? "multiple" : undefined}
      showSearch
      filterOption={false}
      allowClear={allowClear}
      className={className ?? "w-full"}
      placeholder={placeholder}
      disabled={disabled}
      value={multiple ? selectedIds : (selectedIds[0] ?? undefined)}
      options={options}
      loading={list.isFetching}
      onSearch={setSearch}
      onBlur={() => setSearch("")}
      onChange={(v, opt) => {
        const arr = Array.isArray(opt) ? opt : opt ? [opt] : [];
        setPicked((prev) => {
          const next = { ...prev };
          (arr as any[]).forEach((o) => o?.value && (next[o.value] = String(o.label)));
          return next;
        });
        onChange?.(v);
      }}
      notFoundContent={
        list.isError
          ? "Could not load results"
          : list.isFetching
            ? "Searching…"
            : debounced
              ? "No matches"
              : `No ${kind === "brand" ? "brands" : "shops"} available`
      }
    />
  );
}
