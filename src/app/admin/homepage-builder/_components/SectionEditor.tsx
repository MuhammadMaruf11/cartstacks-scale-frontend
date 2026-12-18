/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import Link from "next/link";
import { Button, DatePicker, Drawer, Form, Input, InputNumber, Select, Switch, TreeSelect, Modal } from "antd";
import toast from "react-hot-toast";
import { MinusCircleOutlined, PlusOutlined } from "@ant-design/icons";
import { useCategoryAdminTree } from "@/hooks/useCategories";
import { useStores } from "@/hooks/useStores";
import { useBanners } from "@/hooks/useBanners";
import ProductPickerField from "@/components/admin/ProductPickerField";
import { couponService } from "@/services/couponService";
import ImageUploadField from "@/components/ui/image-uploader/ImageUploadField";
import { asTree, toTreeSelectData } from "@/lib/categoryTree";
import {
  SECTION_DEFS,
  TRUST_ICON_OPTIONS,
  TRUST_THEME_OPTIONS,
  type FieldDef,
} from "@/components/Home/layout/registry";
import type {
  HomeSectionInstance,
  HomeSectionSettings,
} from "@/components/Home/layout/types";

// Settings drawer for ONE section instance. The form is generated from the
// section's registry definition, so a new field there shows up here with no
// extra UI code. Products / shops / categories come from the existing admin
// services — nothing is duplicated or faked.

type PickedRef = { id: string; name: string };

// Stored as [{ id, name }] (backwards compatible with every saved layout). The picker itself is
// the shared, server-backed full-catalog picker: only ids are tracked, names are refreshed from the API.
function ProductsField({
  value,
  onChange,
  hint,
}: {
  value?: PickedRef[];
  onChange?: (v: PickedRef[]) => void;
  hint?: string;
}) {
  const refs = value ?? [];
  const names = useMemo(() => Object.fromEntries(refs.map((r) => [r.id, r.name])), [refs]);
  return (
    <ProductPickerField
      ordered
      max={100}
      hint={hint}
      value={refs.map((r) => r.id)}
      fallbackNames={names}
      onChange={(ids, prods) => {
        const known = new Map(refs.map((r) => [r.id, r.name]));
        prods.forEach((p) => known.set(p.id, p.name));
        onChange?.(ids.map((id) => ({ id, name: known.get(id) ?? "" })));
      }}
    />
  );
}

function ShopsField({
  value,
  onChange,
}: {
  value?: { value: string; label: string }[];
  onChange?: (v: { value: string; label: string }[]) => void;
}) {
  const { data, isLoading } = useStores({ limit: 100, isActive: true });
  const options = useMemo(
    () =>
      ((data?.data?.data ?? data?.data ?? []) as any[]).map((s) => ({
        value: s.id,
        label: s.name,
      })),
    [data],
  );
  return (
    <Select
      mode="multiple"
      labelInValue
      optionFilterProp="label"
      loading={isLoading}
      options={options}
      value={value}
      onChange={(v) => onChange?.(v as any)}
      placeholder="Pick shops (empty = first shops automatically)"
    />
  );
}

function BannersField({
  value,
  onChange,
}: {
  value?: { value: string; label: string }[];
  onChange?: (v: { value: string; label: string }[]) => void;
}) {
  const { data, isLoading } = useBanners({ limit: 100 });
  const options = useMemo(
    () =>
      ((data?.data?.data ?? data?.data ?? []) as any[])
        .filter((b) => b.isActive !== false)
        .map((b) => ({
          value: b.id,
          label: b.title || `Banner ${String(b.id).slice(0, 6)}`,
        })),
    [data],
  );
  return (
    <Select
      mode="multiple"
      labelInValue
      optionFilterProp="label"
      loading={isLoading}
      options={options}
      value={value}
      onChange={(v) => onChange?.(v as any)}
      placeholder="Pick banners (empty = every active banner)"
    />
  );
}

type Opt = { value: string; label: string };

// Real coupons only. Customer-specific / order-generated coupons are never offered (the API is asked for source=manual AND
// anything flagged isGenerated is dropped; the admin API no longer returns phoneNumber / sourceOrderId), and an inactive
// or expired one is labelled because the storefront will not show it.
function CouponsField({ value, onChange }: { value?: Opt[]; onChange?: (v: Opt[]) => void }) {
  const [options, setOptions] = useState<Opt[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    couponService
      .getAll({ limit: 100, source: "manual" })
      .then((res: any) => {
        if (!alive) return;
        const rows = (res?.data?.data ?? res?.data ?? []) as any[];
        const now = Date.now();
        setOptions(
          rows
            .filter((c) => !c.isGenerated)
            .map((c) => {
              const off =
                c.isActive === false ||
                (c.expiresAt && new Date(c.expiresAt).getTime() <= now) ||
                (c.startsAt && new Date(c.startsAt).getTime() > now) ||
                (c.maxUses != null && c.usedCount >= c.maxUses);
              return { value: c.id, label: off ? `${c.code} (not redeemable now, hidden)` : String(c.code) };
            }),
        );
      })
      .catch(() => alive && setFailed(true))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);
  const picked = value ?? [];
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= picked.length) return;
    const next = [...picked];
    [next[i], next[j]] = [next[j], next[i]];
    onChange?.(next);
  };
  return (
    <div className="space-y-2">
      <Select
        mode="multiple"
        labelInValue
        optionFilterProp="label"
        loading={loading}
        options={options}
        value={picked}
        maxTagCount={0}
        maxTagPlaceholder={() => `${picked.length} selected`}
        onChange={(v) => onChange?.(v as any)}
        placeholder="Pick coupons"
        notFoundContent={failed ? "Could not load coupons" : "No coupons"}
      />
      <ol className="space-y-1">
        {picked.map((p, i) => (
          <li key={p.value} className="flex items-center gap-1 rounded-md border border-border-subtle bg-white px-2 py-1 text-sm">
            <span className="w-6 text-xs text-text-secondary/70">{i + 1}.</span>
            <span className="min-w-0 flex-1 truncate">{String(p.label)}</span>
            <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="rounded px-1 hover:bg-surface-muted disabled:opacity-30" aria-label="Move up">↑</button>
            <button type="button" disabled={i === picked.length - 1} onClick={() => move(i, 1)} className="rounded px-1 hover:bg-surface-muted disabled:opacity-30" aria-label="Move down">↓</button>
            <button type="button" onClick={() => onChange?.(picked.filter((x) => x.value !== p.value))} className="rounded px-1 text-badge-discount hover:bg-surface-muted" aria-label="Remove coupon">✕</button>
          </li>
        ))}
      </ol>
    </div>
  );
}

// Same shared media upload every other admin image uses; the form stores the returned URL.
function ImageField({
  value,
  onChange,
  spec = "homeBanner",
}: {
  value?: string;
  onChange?: (v: string) => void;
  spec?: "homeBanner" | "homeCard";
}) {
  return (
    <ImageUploadField
      value={value}
      onChange={(v) => onChange?.(v ?? "")}
      folder="homepage"
      spec={spec}
      label={spec === "homeCard" ? "Card image" : "Section banner"}
      emptyValue=""
    />
  );
}

// Stored as an ISO string; shown in the browser's local time.
function DateTimeField({ value, onChange }: { value?: string | null; onChange?: (v: string | null) => void }) {
  return (
    <DatePicker
      showTime
      allowClear
      className="!w-full"
      value={value ? dayjs(value) : null}
      onChange={(d) => onChange?.(d ? d.toISOString() : null)}
    />
  );
}

function CardsField() {
  return (
    <Form.List name="cards">
      {(fields, { add, remove, move }) => (
        <div className="space-y-3">
          {fields.map(({ key, name, ...rest }, idx) => (
            <div key={key} className="rounded-lg border border-border-subtle p-3">
              <Form.Item {...rest} name={[name, "title"]} label="Title" rules={[{ required: true, message: "Title is required" }]} className="!mb-2">
                <Input maxLength={120} />
              </Form.Item>
              <Form.Item {...rest} name={[name, "text"]} label="Description" className="!mb-2">
                <Input.TextArea rows={2} maxLength={400} />
              </Form.Item>
              <Form.Item {...rest} name={[name, "image"]} label="Image" className="!mb-2">
                <ImageField spec="homeCard" />
              </Form.Item>
              <div className="grid grid-cols-2 gap-2">
                <Form.Item {...rest} name={[name, "link"]} label="Link" className="!mb-0">
                  <Input placeholder="/products or https://…" />
                </Form.Item>
                <Form.Item {...rest} name={[name, "buttonLabel"]} label="Button text" className="!mb-0">
                  <Input maxLength={40} />
                </Form.Item>
              </div>
              <div className="mt-2 flex gap-1">
                <Button size="small" disabled={idx === 0} onClick={() => move(idx, idx - 1)}>↑</Button>
                <Button size="small" disabled={idx === fields.length - 1} onClick={() => move(idx, idx + 1)}>↓</Button>
                <Button type="text" danger size="small" icon={<MinusCircleOutlined />} onClick={() => remove(name)}>
                  Remove card
                </Button>
              </div>
            </div>
          ))}
          <Button type="dashed" block icon={<PlusOutlined />} disabled={fields.length >= 12} onClick={() => add({ title: "", text: "", image: "", link: "", buttonLabel: "" })}>
            Add card
          </Button>
        </div>
      )}
    </Form.List>
  );
}

function CategoryField({
  value,
  onChange,
}: {
  value?: string;
  onChange?: (v?: string) => void;
}) {
  const { data } = useCategoryAdminTree();
  const treeData = useMemo(() => toTreeSelectData(asTree(data)), [data]);
  return (
    <TreeSelect
      allowClear
      showSearch
      treeNodeFilterProp="title"
      treeDefaultExpandAll
      treeData={treeData}
      value={value}
      onChange={(v) => onChange?.(v)}
      placeholder="Select a category"
    />
  );
}

function ItemsField() {
  return (
    <Form.List name="items">
      {(fields, { add, remove }) => (
        <div className="space-y-3">
          {fields.map(({ key, name, ...rest }) => (
            <div key={key} className="rounded-lg border border-border-subtle p-3">
              <div className="grid grid-cols-2 gap-2">
                <Form.Item {...rest} name={[name, "title"]} label="Title" rules={[{ required: true }]} className="!mb-2">
                  <Input />
                </Form.Item>
                <Form.Item {...rest} name={[name, "text"]} label="Text" className="!mb-2">
                  <Input />
                </Form.Item>
                <Form.Item {...rest} name={[name, "icon"]} label="Icon" className="!mb-0">
                  <Select options={TRUST_ICON_OPTIONS} />
                </Form.Item>
                <Form.Item {...rest} name={[name, "theme"]} label="Color" className="!mb-0">
                  <Select options={TRUST_THEME_OPTIONS} />
                </Form.Item>
              </div>
              <Button
                type="text"
                danger
                size="small"
                icon={<MinusCircleOutlined />}
                onClick={() => remove(name)}
                className="mt-2"
              >
                Remove tile
              </Button>
            </div>
          ))}
          <Button
            type="dashed"
            block
            icon={<PlusOutlined />}
            onClick={() =>
              add({ icon: "verified", theme: "blue", title: "", text: "" })
            }
          >
            Add tile
          </Button>
        </div>
      )}
    </Form.List>
  );
}

function renderField(f: FieldDef, hint?: string) {
  switch (f.kind) {
    case "text":
      return <Input placeholder={f.placeholder} />;
    case "textarea":
      return <Input.TextArea rows={3} />;
    case "number":
      return <InputNumber min={f.min} max={f.max} className="!w-full" placeholder="No limit" />;
    case "select":
      return <Select options={f.options} />;
    case "switch":
      return <Switch />;
    case "category":
      return <CategoryField />;
    case "products":
      return <ProductsField hint={hint} />;
    case "shops":
      return <ShopsField />;
    case "banners":
      return <BannersField />;
    case "coupons":
      return <CouponsField />;
    case "image":
      return <ImageField />;
    case "datetime":
      return <DateTimeField />;
    default:
      return null;
  }
}

// settings → form values
function toFormValues(settings: HomeSectionSettings, fields: FieldDef[]) {
  const v: Record<string, any> = { ...settings };
  fields.forEach((f) => {
    if (f.kind === "products") {
      v[f.key] = ((settings[f.key] ?? []) as PickedRef[]).filter((x) => x?.id).map((x) => ({ id: x.id, name: x.name ?? "" }));
    } else if (f.kind === "shops" || f.kind === "banners" || f.kind === "coupons") {
      v[f.key] = ((settings[f.key] ?? []) as PickedRef[]).map((x) => ({
        value: x.id,
        label: x.name,
      }));
    }
  });
  return v;
}

// form values → settings
function toSettings(values: Record<string, any>, fields: FieldDef[]) {
  const out: Record<string, any> = {};
  fields.forEach((f) => {
    const raw = values[f.key];
    if (f.kind === "products") {
      const seen = new Set<string>();
      out[f.key] = ((raw ?? []) as PickedRef[])
        .filter((o) => o?.id && !seen.has(o.id) && !!seen.add(o.id))
        .map((o) => ({ id: o.id, name: String(o.name ?? "").slice(0, 200) }));
    } else if (f.kind === "shops" || f.kind === "banners" || f.kind === "coupons") {
      out[f.key] = ((raw ?? []) as { value: string; label: string }[]).map((o) => ({
        id: o.value,
        // a coupon's status hint is for the picker only, never stored
        name: f.kind === "coupons" ? String(o.label).replace(/ \(not redeemable now, hidden\)$/, "") : String(o.label),
      }));
    } else if (f.kind === "number") {
      out[f.key] = raw === null || raw === undefined || raw === "" ? null : Number(raw);
    } else if (f.kind === "category") {
      out[f.key] = raw || null;
    } else if (f.kind === "items") {
      out[f.key] = raw ?? [];
    } else if (f.kind === "cards") {
      out[f.key] = ((raw ?? []) as any[])
        .filter((c) => c && String(c.title ?? "").trim())
        .map((c) => ({
          title: String(c.title).trim(),
          text: String(c.text ?? ""),
          image: String(c.image ?? ""),
          link: String(c.link ?? "").trim(),
          buttonLabel: String(c.buttonLabel ?? ""),
        }));
    } else if (f.kind === "datetime") {
      out[f.key] = raw || null;
    } else {
      out[f.key] = raw ?? "";
    }
  });
  return out;
}

const LINK_RE = /^(\/(?!\/)\S*|https?:\/\/\S+)$/i;

// Checks that mirror the server's rules, so the admin hears about a slip before saving.
function validateCommon(type: string, v: Record<string, any>): string | null {
  if (v.startAt && v.endAt && new Date(v.endAt).getTime() <= new Date(v.startAt).getTime()) {
    return "“Hide after” must be later than “Show from”.";
  }
  for (const k of ["bannerLink"]) {
    if (v[k] && !LINK_RE.test(String(v[k]).trim())) return "Banner link must be a site path (/products) or an http(s) link.";
  }
  for (const c of v.cards ?? []) {
    if (c?.link && !LINK_RE.test(String(c.link).trim())) return `Card “${c.title ?? ""}”: link must be a site path or an http(s) link.`;
  }
  if (type === "offers-coupons" && !(v.coupons ?? []).length) return "Pick at least one coupon.";
  if (type === "daily-deals" && v.source !== "flash-sale" && !(v.products ?? []).length) return "Pick products, or switch the source to the active flash sale.";
  if (type === "clearance" && v.source === "selected" && !(v.products ?? []).length) return "Pick at least one product for the hand-picked source.";
  if (type === "trending" && v.source === "selected" && !(v.products ?? []).length) return "Pick at least one product, or switch to the automatic source.";
  if (type === "seasonal-collection" && !(v.products ?? []).length) return "Pick at least one product.";
  return null;
}

interface EditorProps {
  section: HomeSectionInstance | null;
  saving: boolean;
  onClose: () => void;
  onApply: (id: string, settings: HomeSectionSettings) => void;
  /** where the section sits on the Homepage, for the "where it appears" note */
  position?: { index: number; total: number; before?: string; after?: string };
}

export default function SectionEditor(props: EditorProps) {
  // Mounted only while a section is being edited (fresh form per section).
  if (!props.section) return null;
  return <EditorInner key={props.section.id} {...props} section={props.section} />;
}

function EditorInner({
  section,
  saving,
  onClose,
  onApply,
  position,
}: EditorProps & { section: HomeSectionInstance }) {
  const [form] = Form.useForm();
  const def = SECTION_DEFS[section.type];
  const watched = Form.useWatch([], form);

  useEffect(() => {
    form.setFieldsValue(toFormValues(section.settings, def.fields));
  }, [section, def, form]);

  const submit = async () => {
    const values = await form.validateFields();
    const bad = validateCommon(section.type, values);
    if (bad) {
      toast.error(bad);
      return;
    }
    // A section that would render nothing is almost certainly a slip: say so before saving.
    if (section.type === "product-section") {
      if (values.source === "category" && !values.categoryId) {
        toast.error("Choose a category for the category source.");
        return;
      }
      if (values.source === "selected" && !(values.products ?? []).length) {
        toast.error("Pick at least one product for the hand-picked source.");
        return;
      }
    }
    onApply(section.id, { ...section.settings, ...toSettings(values, def.fields) });
  };

  // Never lose edits by accident: closing with changes asks first.
  const requestClose = () => {
    if (!form.isFieldsTouched()) return onClose();
    Modal.confirm({
      title: "Discard your changes?",
      content: "You changed this section but have not applied the changes.",
      okText: "Discard",
      okButtonProps: { danger: true },
      cancelText: "Keep editing",
      onOk: onClose,
    });
  };

  const sectionName = String(section.settings.title ?? "").trim();

  return (
    <Drawer
      open
      width={560}
      onClose={requestClose}
      destroyOnHidden
      mask={{ closable: false }}
      title={`Edit: ${def.label}${sectionName ? ` — ${sectionName}` : ""}`}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={requestClose}>Cancel</Button>
          <Button type="primary" loading={saving} onClick={submit}>
            Apply to preview
          </Button>
        </div>
      }
    >
      <p className="mb-2 text-sm text-text-secondary/70">{def.description}</p>
      {position && (
        <p className="mb-4 rounded-md bg-surface-bg px-3 py-2 text-xs text-text-secondary/80">
          <b>Where it appears:</b> section {position.index + 1} of {position.total} on the Homepage
          {position.before ? `, right after “${position.before}”` : ", at the very top (below the header)"}
          {position.after ? ` and before “${position.after}”` : ", at the very bottom (above the footer)"}
          {section.enabled ? "." : ". It is currently hidden, so visitors do not see it."} Changes appear in the draft preview;
          visitors see them after you click Publish.
        </p>
      )}
      <Form form={form} layout="vertical" requiredMark={false}>
        {def.fields.map((f) => {
          if (f.showIf) {
            const current = watched?.[f.showIf.key] ?? section.settings[f.showIf.key];
            if (!f.showIf.in.includes(current)) return null;
          }
          if (f.kind === "cards") {
            return (
              <div key={f.key}>
                <div className="mb-2 text-sm font-medium">{f.label}</div>
                <CardsField />
              </div>
            );
          }
          if (f.kind === "items") {
            return (
              <div key={f.key}>
                <div className="mb-2 text-sm font-medium">{f.label}</div>
                <ItemsField />
              </div>
            );
          }
          return (
            <Form.Item
              key={f.key}
              name={f.key}
              label={f.label}
              extra={f.help}
              valuePropName={f.kind === "switch" ? "checked" : "value"}
            >
              {renderField(f, def.type === "daily-deals" ? "Selected products appear in the Daily Deals rail of this section." : `Selected products appear in “${sectionName || def.label}” on the Homepage.`)}
            </Form.Item>
          );
        })}
      </Form>
      {def.manageHref && (
        <div className="mt-2 rounded-lg bg-surface-bg p-3 text-xs text-text-secondary/80">
          The underlying data is managed in its own screen:{" "}
          <Link href={def.manageHref} className="font-semibold text-primary underline" target="_blank">
            {def.manageLabel}
          </Link>
          . Removing this section from the layout never deletes that data.
        </div>
      )}
      {!def.allowMultiple && (
        <p className="mt-3 text-xs text-badge-flash">Only one of these is allowed: {def.multipleNote}</p>
      )}
    </Drawer>
  );
}
