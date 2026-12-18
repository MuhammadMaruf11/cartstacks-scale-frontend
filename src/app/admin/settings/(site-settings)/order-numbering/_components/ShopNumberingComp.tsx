"use client";

import { useState } from "react";
import { Button, Input, InputNumber, Select, Skeleton, Tag } from "antd";
import toast from "react-hot-toast";
import { apiErrorMessage } from "@/lib/apiError";
import { useOrderNumbering, useUpdateShopNumbering } from "@/hooks/useOrderNumbering";
import type { ShopNumbering } from "@/services/orderNumberingService";

const PREFIX_RE = /^[A-Z0-9]{1,12}$/;
const SEPARATORS = [
  { value: "-", label: "Dash ( - )" },
  { value: "", label: "None" },
  { value: "_", label: "Underscore ( _ )" },
  { value: "/", label: "Slash ( / )" },
];

function preview(prefix: string, separator: string, padding: number, n: number) {
  return `${prefix}${separator}${String(n).padStart(padding, "0")}`;
}

function ShopRow({ shop }: { shop: ShopNumbering }) {
  const { mutate, isPending } = useUpdateShopNumbering();
  const [prefix, setPrefix] = useState(shop.prefix);
  const [separator, setSeparator] = useState(shop.separator);
  const [padding, setPadding] = useState(shop.padding);
  const [nextValue, setNextValue] = useState(shop.nextValue);

  const valid = PREFIX_RE.test(prefix) && padding >= 1 && padding <= 12 && nextValue >= shop.nextValue;
  const changed =
    prefix !== shop.prefix || separator !== shop.separator || padding !== shop.padding || nextValue !== shop.nextValue;

  const save = () =>
    mutate(
      {
        storeId: shop.storeId,
        prefix,
        separator,
        padding,
        ...(nextValue !== shop.nextValue ? { nextValue } : {}),
      },
      {
        onSuccess: (r) => {
          setNextValue(r.nextValue);
          toast.success(`${shop.name}: next order will be ${r.nextNumber}`);
        },
        onError: (e) => toast.error(apiErrorMessage(e, "Could not save the numbering settings")),
      },
    );

  return (
    <div className="grid grid-cols-1 items-end gap-3 border-b border-border/60 py-3 md:grid-cols-[1.2fr_1fr_1fr_0.8fr_1fr_auto]">
      <div className="min-w-0">
        <div className="truncate font-medium">{shop.name}</div>
        <div className="mt-0.5 flex gap-1">
          {!shop.isActive && <Tag>Inactive</Tag>}
          {!shop.configured && <Tag color="gold">Default (not saved yet)</Tag>}
        </div>
      </div>
      <div>
        <label className="mb-1 block text-xs text-text-secondary">Prefix</label>
        <Input
          value={prefix}
          maxLength={12}
          status={PREFIX_RE.test(prefix) ? undefined : "error"}
          onChange={(e) => setPrefix(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
        />
      </div>
      <div>
        <label className="mb-1 block text-xs text-text-secondary">Separator</label>
        <Select value={separator} onChange={setSeparator} options={SEPARATORS} className="w-full" />
      </div>
      <div>
        <label className="mb-1 block text-xs text-text-secondary">Digits</label>
        <InputNumber min={1} max={12} value={padding} onChange={(v) => setPadding(Number(v ?? 6))} className="w-full" />
      </div>
      <div>
        <label className="mb-1 block text-xs text-text-secondary">Next number (never lower)</label>
        <InputNumber
          min={shop.nextValue}
          value={nextValue}
          precision={0}
          status={nextValue >= shop.nextValue ? undefined : "error"}
          onChange={(v) => setNextValue(Number(v ?? shop.nextValue))}
          className="w-full"
        />
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-xs text-text-secondary">
          Next: <b>{valid ? preview(prefix, separator, padding, nextValue) : "…"}</b>
        </span>
        <Button type="primary" disabled={!valid || !changed} loading={isPending} onClick={save}>
          Save
        </Button>
      </div>
    </div>
  );
}

export default function ShopNumberingComp() {
  const { data, isLoading, isError } = useOrderNumbering();

  if (isLoading) {
    return (
      <div className="admin-card">
        <Skeleton active paragraph={{ rows: 4 }} />
      </div>
    );
  }
  if (isError || !data) {
    return <div className="admin-card text-sm text-red-600">Could not load the shop numbering settings.</div>;
  }

  return (
    <div className="admin-card space-y-3">
      <div>
        <h2 className="text-base font-semibold">Shop order numbers</h2>
        <p className="text-sm text-text-secondary">
          Every shop counts its own orders (for example <b>SHOPA-000001</b> and <b>SHOPB-000001</b>). An order uses the shop
          that carries all of its products; orders that fit no single shop use the global number above (
          <b>{data.global.nextNumber}</b> is next).
        </p>
      </div>
      <ul className="list-disc space-y-1 pl-5 text-sm text-text-secondary">
        <li>Prefixes must be unique across shops. Existing order numbers are never changed.</li>
        <li>The next number can only go up, so a number is never used twice.</li>
        <li>Counters advance safely even when several orders arrive at the same moment.</li>
      </ul>
      {data.shops.length === 0 ? (
        <p className="text-sm text-text-secondary">No shops yet.</p>
      ) : (
        <div>
          {data.shops.map((s) => (
            <ShopRow key={`${s.storeId}:${s.nextValue}:${s.prefix}:${s.separator}:${s.padding}`} shop={s} />
          ))}
        </div>
      )}
    </div>
  );
}
