/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useMemo, useState } from "react";
import { Alert, Button, Checkbox, Empty, Input, Pagination, Popconfirm, Select, Spin, Tabs, Tag, TreeSelect } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { useDebounce } from "@/hooks/useDebounce";
import { useCategoryAdminTree } from "@/hooks/useCategories";
import { asTree, toTreeSelectData } from "@/lib/categoryTree";
import { fetchPickerProducts, type PickerProduct } from "@/services/productService";

// ONE reusable, server-backed product picker (Homepage sections, Flash Sale,
// Campaigns, Shops ...). It never loads the catalog: results are searched and
// paginated by the API (name / slug / SKU / variation SKU, category, brand,
// status, stock) and the selection lives only as a list of ids, so it survives
// searching, filtering and page changes. Names / images / stock of the selected
// products are hydrated by id, so a selection is always reviewable.

const PAGE_SIZE = 20;
const money = (n: number | null) => (n === null ? "—" : `৳${n.toLocaleString("en-US")}`);

export interface ProductPickerProps {
  value?: string[];
  /** `products` = the full summaries of the new selection, in order (those still loading are omitted). */
  onChange?: (ids: string[], products: PickerProduct[]) => void;
  /** Reports every product seen so far (results + hydrated selection). */
  onResultsChange?: (products: PickerProduct[]) => void;
  /** Show move up / down for the selected list (use where order matters). */
  ordered?: boolean;
  /** Hard cap on how many products can be selected. */
  max?: number;
  /** Names stored with an older saved selection, shown until the product is loaded. */
  fallbackNames?: Record<string, string>;
  /** Business rule: return a reason to make a product unselectable (e.g. "No price"). */
  blockReason?: (p: PickerProduct) => string | null;
  /** Hint shown above the list, e.g. where the selection will appear. */
  hint?: string;
}

function StatusTags({ p }: { p: PickerProduct }) {
  const visible = p.isActive && p.isPublished;
  return (
    <span className="flex flex-wrap gap-1">
      {!visible && <Tag color="red" className="!m-0">{!p.isActive ? "Inactive" : "Unpublished"}</Tag>}
      {p.stock <= 0 ? <Tag color="orange" className="!m-0">Out of stock</Tag> : <Tag className="!m-0">Stock {p.stock}</Tag>}
    </span>
  );
}

function Row({ p, right, left }: { p: PickerProduct; left?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 border-b border-slate-100 px-3 py-2 last:border-b-0">
      {left}
      {p.thumbnail ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.thumbnail} alt="" className="h-10 w-10 shrink-0 rounded object-cover" />
      ) : (
        <div className="h-10 w-10 shrink-0 rounded bg-slate-100" />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-800">{p.name}</p>
        <p className="truncate text-xs text-slate-500">
          {p.sku ? `SKU ${p.sku} · ` : ""}
          {p.salePrice !== null && p.price !== null && p.salePrice < p.price ? (
            <>
              <b>{money(p.salePrice)}</b> <s>{money(p.price)}</s>
            </>
          ) : (
            money(p.price)
          )}
          {p.category ? ` · ${p.category.name}` : ""}
        </p>
      </div>
      <StatusTags p={p} />
      {right}
    </div>
  );
}

const BRAND_PAGE = 20;
type BrandPage = { items: { id: string; name: string }[]; hasMore: boolean };
const unwrapBrands = (body: any): BrandPage["items"] =>
  (Array.isArray(body?.data) ? body.data : (body?.data?.data ?? [])).map((b: any) => ({ id: b.id, name: b.name }));

// Searchable, server-side brand filter: loads one small page per request (search + "scroll for more"),
// so every brand can be found without ever loading the whole brand table into the browser.
function BrandFilter({ value, onChange }: { value?: string; onChange: (v?: string) => void }) {
  const [text, setText] = useState("");
  const term = useDebounce(text.trim(), 300);
  const list = useInfiniteQuery({
    queryKey: ["brand-filter", term],
    initialPageParam: 1,
    queryFn: async ({ pageParam }): Promise<BrandPage> => {
      const { data } = await clientApi.get(endpoints.brands.list, {
        params: { search: term || undefined, page: pageParam, limit: BRAND_PAGE },
      });
      const items = unwrapBrands(data);
      return { items, hasMore: items.length === BRAND_PAGE };
    },
    getNextPageParam: (last, all) => (last.hasMore ? all.length + 1 : undefined),
    staleTime: 60_000,
  });
  // label of the currently chosen brand even when it is not in the loaded pages
  const chosen = useQuery({
    queryKey: ["brand-filter-selected", value],
    enabled: !!value,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data } = await clientApi.get(endpoints.brands.list, { params: { ids: value, limit: 1 } });
      return unwrapBrands(data)[0] ?? null;
    },
  });
  const options = useMemo(() => {
    const seen = new Set<string>();
    const out = (list.data?.pages ?? []).flatMap((p) => p.items).filter((b) => !seen.has(b.id) && !!seen.add(b.id));
    if (value && !seen.has(value) && chosen.data) out.unshift(chosen.data);
    return out.map((b) => ({ value: b.id, label: b.name }));
  }, [list.data, chosen.data, value]);

  return (
    <Select
      allowClear
      showSearch
      filterOption={false}
      searchValue={text}
      onSearch={setText}
      onChange={(v) => {
        onChange(v);
        setText("");
      }}
      onOpenChange={(open) => !open && setText("")}
      onPopupScroll={(e) => {
        const el = e.target as HTMLElement;
        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 24 && list.hasNextPage && !list.isFetchingNextPage) {
          void list.fetchNextPage();
        }
      }}
      value={value}
      options={options}
      loading={list.isFetching}
      notFoundContent={list.isFetching ? <Spin size="small" /> : "No brand found"}
      placeholder="Brand"
    />
  );
}

export default function ProductPickerField({
  value = [],
  onChange,
  onResultsChange,
  ordered = false,
  max,
  fallbackNames,
  blockReason,
  hint,
}: ProductPickerProps) {
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState<string>();
  const [brandId, setBrandId] = useState<string>();
  const [status, setStatus] = useState<"active" | "hidden">();
  const [stockStatus, setStockStatus] = useState<"in_stock" | "out_of_stock">();
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState("browse");
  const q = useDebounce(search.trim(), 350);

  // Any filter change goes back to page 1.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setPage(1), [q, categoryId, brandId, status, stockStatus]);

  const { data: catData } = useCategoryAdminTree();
  const treeData = useMemo(() => toTreeSelectData(asTree(catData)), [catData]);
  const results = useQuery({
    queryKey: ["product-picker", { q, categoryId, brandId, status, stockStatus, page }],
    queryFn: () =>
      fetchPickerProducts({ search: q || undefined, categoryId, brandId, status, stockStatus, page, limit: PAGE_SIZE }),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
  const rows = results.data?.data ?? [];
  const total = results.data?.meta.total ?? 0;

  // id -> summary for everything we have seen (results + hydrated selection)
  const [cache] = useState(() => new Map<string, PickerProduct>());
  rows.forEach((p) => cache.set(p.id, p));

  const idsKey = value.join(",");
  const missingFromCache = value.filter((id) => !cache.has(id));
  const hydrate = useQuery({
    queryKey: ["product-picker-ids", missingFromCache.join(",")],
    queryFn: () => fetchPickerProducts({ ids: missingFromCache.join(",") }),
    enabled: missingFromCache.length > 0,
    staleTime: 30_000,
  });
  (hydrate.data?.data ?? []).forEach((p) => cache.set(p.id, p));
  // ids the server no longer knows (deleted products)
  const gone = useMemo(
    () => new Set(hydrate.isSuccess ? missingFromCache.filter((id) => !cache.has(id)) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hydrate.isSuccess, hydrate.data, idsKey],
  );

  const selectedProducts = value.map((id) => cache.get(id)).filter((p): p is PickerProduct => !!p);

  useEffect(() => {
    onResultsChange?.(Array.from(cache.values()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results.data, hydrate.data]);

  const selected = new Set(value);
  const atMax = max !== undefined && value.length >= max;
  const emit = (ids: string[]) =>
    onChange?.(
      ids,
      ids.map((id) => cache.get(id)).filter((p): p is PickerProduct => !!p),
    );

  const toggle = (p: PickerProduct) => {
    if (selected.has(p.id)) return emit(value.filter((x) => x !== p.id));
    if (atMax || blockReason?.(p)) return;
    emit([...value, p.id]);
  };

  const selectable = rows.filter((p) => !selected.has(p.id) && !blockReason?.(p));
  const pageAllSelected = rows.length > 0 && rows.every((p) => selected.has(p.id) || blockReason?.(p));
  const togglePage = () => {
    if (pageAllSelected) return emit(value.filter((id) => !rows.some((p) => p.id === id)));
    const room = max === undefined ? selectable.length : Math.max(0, max - value.length);
    emit([...value, ...selectable.slice(0, room).map((p) => p.id)]);
  };

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= value.length) return;
    const next = [...value];
    [next[i], next[j]] = [next[j], next[i]];
    emit(next);
  };

  const filtersActive = !!(q || categoryId || brandId || status || stockStatus);

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <Tabs
        activeKey={tab}
        onChange={setTab}
        size="small"
        className="px-3"
        items={[
          { key: "browse", label: "Find products" },
          { key: "selected", label: `Selected (${value.length}${max ? `/${max}` : ""})` },
        ]}
      />

      {tab === "browse" ? (
        <>
          <div className="space-y-2 border-y border-slate-200 bg-slate-50 p-3">
            <Input
              allowClear
              prefix={<SearchOutlined className="text-slate-400" />}
              placeholder="Search the whole catalog by name, SKU or slug…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
              <TreeSelect
                allowClear
                showSearch
                treeNodeFilterProp="title"
                treeData={treeData}
                value={categoryId}
                onChange={setCategoryId}
                placeholder="Category"
                popupMatchSelectWidth={false}
              />
              <BrandFilter value={brandId} onChange={setBrandId} />
              <Select
                allowClear
                value={status}
                onChange={setStatus}
                placeholder="Visibility"
                options={[
                  { value: "active", label: "Visible on storefront" },
                  { value: "hidden", label: "Inactive / unpublished" },
                ]}
              />
              <Select
                allowClear
                value={stockStatus}
                onChange={setStockStatus}
                placeholder="Stock"
                options={[
                  { value: "in_stock", label: "In stock" },
                  { value: "out_of_stock", label: "Out of stock" },
                ]}
              />
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{results.isFetching ? "Searching…" : `${total.toLocaleString("en-US")} product${total === 1 ? "" : "s"} found`}</span>
              <span className="flex items-center gap-3">
                {filtersActive && (
                  <button
                    type="button"
                    className="underline"
                    onClick={() => {
                      setSearch("");
                      setCategoryId(undefined);
                      setBrandId(undefined);
                      setStatus(undefined);
                      setStockStatus(undefined);
                    }}
                  >
                    Clear filters
                  </button>
                )}
                <Checkbox checked={pageAllSelected} onChange={togglePage} disabled={rows.length === 0}>
                  Select this page
                </Checkbox>
              </span>
            </div>
            {hint && <p className="text-xs text-slate-500">{hint}</p>}
          </div>

          {results.isError ? (
            <div className="p-3">
              <Alert
                type="error"
                showIcon
                title="Could not load products"
                description="Check your connection or permissions, then try again."
                action={<Button size="small" onClick={() => results.refetch()}>Retry</Button>}
              />
            </div>
          ) : (
            <div className={`max-h-96 overflow-y-auto ${results.isFetching && rows.length ? "opacity-60" : ""}`}>
              {results.isLoading ? (
                <div className="flex justify-center py-10"><Spin /></div>
              ) : rows.length === 0 ? (
                <Empty
                  className="py-8"
                  description={filtersActive ? "No product matches this search. Try fewer words or clear the filters." : "The catalog has no products yet."}
                />
              ) : (
                rows.map((p) => {
                  const blocked = !selected.has(p.id) ? blockReason?.(p) : null;
                  const disabled = !selected.has(p.id) && (atMax || !!blocked);
                  return (
                    <label key={p.id} className={disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:bg-slate-50"} title={blocked ?? (atMax && !selected.has(p.id) ? `Limit of ${max} reached` : undefined)}>
                      <Row p={p} left={<Checkbox checked={selected.has(p.id)} disabled={disabled} onChange={() => toggle(p)} />} right={blocked ? <Tag className="!m-0">{blocked}</Tag> : null} />
                    </label>
                  );
                })
              )}
            </div>
          )}

          {total > PAGE_SIZE && (
            <div className="flex justify-center border-t border-slate-200 py-2">
              <Pagination size="small" current={page} pageSize={PAGE_SIZE} total={total} showSizeChanger={false} onChange={setPage} />
            </div>
          )}
        </>
      ) : (
        <div className="border-t border-slate-200">
          {value.length === 0 ? (
            <Empty className="py-8" description="Nothing selected yet. Use “Find products” to search the catalog and tick products." />
          ) : (
            <>
              <div className="flex items-center justify-between bg-slate-50 px-3 py-2 text-xs text-slate-500">
                <span>
                  {value.length} selected{ordered ? " · shown in this order" : ""}
                  {hydrate.isFetching ? " · loading details…" : ""}
                </span>
                <Popconfirm title="Remove all selected products?" okText="Remove all" okButtonProps={{ danger: true }} onConfirm={() => emit([])}>
                  <button type="button" className="text-red-600 underline">Clear all</button>
                </Popconfirm>
              </div>
              <div className="max-h-96 overflow-y-auto">
                {value.map((id, i) => {
                  const p = cache.get(id);
                  const controls = (
                    <span className="flex items-center gap-1">
                      {ordered && (
                        <>
                          <Button size="small" type="text" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">↑</Button>
                          <Button size="small" type="text" disabled={i === value.length - 1} onClick={() => move(i, 1)} aria-label="Move down">↓</Button>
                        </>
                      )}
                      <Button size="small" type="text" danger onClick={() => emit(value.filter((x) => x !== id))} aria-label="Remove product">✕</Button>
                    </span>
                  );
                  if (p) return <Row key={id} p={p} left={ordered ? <span className="w-5 text-xs text-slate-400">{i + 1}</span> : undefined} right={controls} />;
                  return (
                    <div key={id} className="flex items-center gap-3 border-b border-slate-100 px-3 py-2 text-sm last:border-b-0">
                      {ordered && <span className="w-5 text-xs text-slate-400">{i + 1}</span>}
                      <span className="min-w-0 flex-1 truncate text-slate-600">{fallbackNames?.[id] ?? "Loading…"}</span>
                      {gone.has(id) && <Tag color="red" className="!m-0">Product no longer exists</Tag>}
                      {controls}
                    </div>
                  );
                })}
              </div>
              {selectedProducts.some((p) => !(p.isActive && p.isPublished)) && (
                <p className="border-t border-slate-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  Some selected products are inactive or unpublished — the storefront skips them until they are published again.
                </p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
