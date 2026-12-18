/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useFormContext, Controller } from "react-hook-form";
import { useState } from "react";
import { Button, Input, Modal } from "antd";
import toast from "react-hot-toast";
import { notify } from "@/lib/notify";
import { copyText } from "@/lib/clipboard";
import ProductPickerField from "@/components/admin/ProductPickerField";
import { fetchProductBySlug, type PickerProduct } from "@/services/productService";
import { ProductFormValues } from "../types";
import MultiTagInput from "../fields/MultiTagInput";
import ImageDropzone from "../fields/ImageDropzone";

const MAX_TAGS = 30; // same ceiling the API enforces

export default function SeoSetupTab() {
  const { control, getValues, setValue } = useFormContext<ProductFormValues>();
  const [copyOpen, setCopyOpen] = useState(false);
  const [source, setSource] = useState<PickerProduct | null>(null);
  const [copying, setCopying] = useState(false);

  // Adds another product's tags to this product's tags. Existing tags are never removed or
  // reordered, duplicates are ignored (case-insensitive), and nothing is saved until the form is.
  // Copies every tag currently in the field as ONE plain-text, comma-separated string, e.g.
  // "Men's Fashion, Summer Collection". Pasting it back into the field splits it into tags again.
  const handleCopyTags = async () => {
    const tags = ((getValues("seo.metaTags") ?? []) as string[]).map((t) => String(t).trim()).filter(Boolean);
    if (tags.length === 0) {
      notify.info("There are no tags to copy.");
      return;
    }
    if (await copyText(tags.join(", "))) toast.success(`${tags.length} tag${tags.length === 1 ? "" : "s"} copied`);
    else toast.error("Could not copy. Select the tags and copy them manually.");
  };

  const copyTags = async () => {
    if (!source) return;
    setCopying(true);
    try {
      const res: any = await fetchProductBySlug(source.slug);
      const prod = res?.data?.data ?? res?.data ?? res;
      const incoming: string[] = (Array.isArray(prod?.metaTags) ? prod.metaTags : Array.isArray(prod?.seo?.metaTags) ? prod.seo.metaTags : [])
        .map((t: unknown) => String(t).trim())
        .filter(Boolean);
      if (incoming.length === 0) {
        notify.info(`“${source.name}” has no tags to copy.`);
        return;
      }
      const current = (getValues("seo.metaTags") ?? []) as string[];
      const seen = new Set(current.map((t) => t.toLowerCase()));
      const fresh = incoming.filter((t) => !seen.has(t.toLowerCase()) && !!seen.add(t.toLowerCase()));
      if (fresh.length === 0) {
        notify.info("All of those tags are already on this product.");
        return;
      }
      const room = Math.max(0, MAX_TAGS - current.length);
      const added = fresh.slice(0, room);
      if (added.length === 0) {
        notify.warning(`This product already has the maximum of ${MAX_TAGS} tags.`);
        return;
      }
      setValue("seo.metaTags", [...current, ...added], { shouldDirty: true });
      toast.success(
        `${added.length} tag${added.length === 1 ? "" : "s"} copied from “${source.name}”` +
          (fresh.length > added.length ? ` (${fresh.length - added.length} skipped: ${MAX_TAGS}-tag limit)` : "") +
          ". Save the product to keep them.",
      );
      setCopyOpen(false);
      setSource(null);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Could not read that product's tags. Nothing was changed.");
    } finally {
      setCopying(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium text-text-secondary mb-1">
          Meta Title
        </label>
        <Controller
          name="seo.metaTitle"
          control={control}
          render={({ field }) => (
            <Input
              {...field}
              value={field.value || ""}
              placeholder="SEO Title"
              size="large"
              showCount
            />
          )}
        />
        <p className="mt-1 text-xs text-text-secondary/70">
          Recommended up to 60 characters. Leave blank to use the product name.
        </p>
      </div>

      <div>
        <label className="block text-sm font-medium text-text-secondary mb-1">
          Meta Description
        </label>
        <Controller
          name="seo.metaDescription"
          control={control}
          render={({ field }) => (
            <Input.TextArea
              {...field}
              rows={3}
              showCount
              placeholder="Brief summary for search engine results..."
            />
          )}
        />
        <p className="mt-1 text-xs text-text-secondary/70">
          Recommended up to 160 characters. Leave blank to use the short description.
        </p>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <label className="block text-sm font-medium text-text-secondary">Meta Tags</label>
          <span className="flex gap-2">
            <Button size="small" onClick={handleCopyTags}>
              Copy Tags
            </Button>
            <Button size="small" onClick={() => setCopyOpen(true)}>
              Import from another product
            </Button>
          </span>
        </div>
        <Controller
          name="seo.metaTags"
          control={control}
          render={({ field }) => (
            <MultiTagInput
              value={field.value || []}
              onChange={field.onChange}
              placeholder="Type tag and press Enter"
            />
          )}
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-text-secondary mb-1">
          Canonical URL override <span className="font-normal text-text-muted">(optional)</span>
        </label>
        <Controller
          name="seo.canonicalUrl"
          control={control}
          render={({ field, fieldState }) => (
            <>
              <Input {...field} value={field.value ?? ""} size="large" maxLength={500} placeholder="https://your-store.com/products/…" status={fieldState.error ? "error" : undefined} />
              {fieldState.error && <p className="mt-1 text-xs text-red-600">{fieldState.error.message}</p>}
            </>
          )}
        />
        <p className="mt-1 text-xs text-text-secondary/70">
          Leave blank to use this product&apos;s own page URL (recommended). Only a URL on your own site is used.
        </p>
      </div>

      <div>
        <label className="block text-sm font-medium text-text-secondary mb-2">
          Meta Image
        </label>
        <Controller
          name="seo.metaImage"
          control={control}
          render={({ field }) => (
            <ImageDropzone
              value={field.value}
              onChange={field.onChange}
              maxCount={1}
              spec="seoImage"
              label="Meta image"
            />
          )}
        />
      </div>
      <Modal
        open={copyOpen}
        title="Copy tags from another product"
        width={780}
        okText="Copy tags"
        okButtonProps={{ disabled: !source }}
        confirmLoading={copying}
        onOk={copyTags}
        onCancel={() => {
          setCopyOpen(false);
          setSource(null);
        }}
        destroyOnHidden
      >
        <p className="mb-2 text-sm text-text-secondary/80">
          Pick one product. Its tags are added to this product&apos;s tags; existing tags are kept and duplicates are skipped.
        </p>
        <ProductPickerField
          max={1}
          value={source ? [source.id] : []}
          onChange={(_ids, prods) => setSource(prods[0] ?? null)}
        />
      </Modal>
    </div>
  );
}
