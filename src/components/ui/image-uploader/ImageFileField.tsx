/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "antd";
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CheckCircleFilled,
  ClockCircleOutlined,
  CloseCircleFilled,
  DeleteOutlined,
  SwapOutlined,
} from "@ant-design/icons";
import { notify } from "@/lib/notify";
import { IMAGE_ACCEPT, formatFileSize, validateImageFile } from "@/lib/imageUpload";
import { resolveImageSpec, specAspectCss, type ImageSpec, type ImageSpecKey } from "@/lib/imageSpecs";
import ImageDropArea from "./ImageDropArea";
import ImageSpecHint from "./ImageSpecHint";

// DEFERRED-UPLOAD image field: files stay in the browser until the parent
// form is submitted (the form then sends them to its existing API as
// multipart). Shows a real preview, "ready / saved" status, replace + remove,
// and (multi mode) drag / arrow reordering — the emitted order IS the saved
// order.
//
// Value shapes accepted (any mix): URL string, `{ url }`, `{ secureUrl }`,
// `{ uid, name, url, originFileObj }`, a File, or an array of those.
// Emitted shape: `{ uid, name, url?, originFileObj? }` — `originFileObj` for
// NEW files, `url` for saved ones. `emit="array"` always emits an array (the
// antd fileList shape some forms read `[0].originFileObj` from).

export interface FileFieldItem {
  uid: string;
  name: string;
  url?: string;
  originFileObj?: File;
}

export interface ImageFileFieldProps {
  value?: unknown;
  onChange?: (val: any) => void;
  maxCount?: number;
  multiple?: boolean;
  spec?: ImageSpecKey | ImageSpec;
  label?: string;
  disabled?: boolean;
  emit?: "auto" | "array";
  /** false = SAVED images can only be replaced (the API has no way to clear them); not-yet-saved files can always be removed */
  allowRemove?: boolean;
  /** keep single preview contained (size charts, logos) instead of cropped */
  contain?: boolean;
}

export function toItem(raw: any, index: number): FileFieldItem | null {
  if (!raw) return null;
  if (typeof raw === "string") {
    return { uid: raw, name: raw.split("/").pop()?.split("?")[0] || `image-${index}`, url: raw };
  }
  const file: File | undefined =
    raw.originFileObj instanceof File ? raw.originFileObj : raw instanceof File ? raw : undefined;
  const url: string | undefined = raw.url ?? raw.secureUrl ?? raw.thumbUrl ?? undefined;
  if (!file && !url) return null;
  return {
    uid: raw.uid || (file ? `file-${file.name}-${file.size}-${file.lastModified}` : `existing-${index}`),
    name: raw.name || file?.name || `image-${index}`,
    url: file ? undefined : url,
    originFileObj: file,
  };
}

const newUid = (i: number) => `new-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`;

export default function ImageFileField({
  value,
  onChange,
  maxCount = 1,
  multiple = false,
  spec,
  label,
  disabled = false,
  emit = "auto",
  contain = false,
  allowRemove = true,
}: ImageFileFieldProps) {
  const s = resolveImageSpec(spec);
  const name = label || s.label;
  const raw = Array.isArray(value) ? value : value ? [value] : [];
  const items = raw.map(toItem).filter((x): x is FileFieldItem => !!x);
  const single = maxCount === 1 && !multiple;

  // object URLs for NEW files: created once per File, revoked when that File
  // leaves the value or on unmount (and only then)
  const urlCache = useRef<Map<File, string>>(new Map());
  const previewFor = (item: FileFieldItem): string | undefined => {
    if (!item.originFileObj) return item.url;
    let u = urlCache.current.get(item.originFileObj);
    if (!u) {
      u = URL.createObjectURL(item.originFileObj);
      urlCache.current.set(item.originFileObj, u);
    }
    return u;
  };
  const liveKey = items.map((i) => i.uid).join("|");
  useEffect(() => {
    const live = new Set(items.map((i) => i.originFileObj).filter(Boolean) as File[]);
    for (const [file, url] of urlCache.current) {
      if (!live.has(file)) {
        URL.revokeObjectURL(url);
        urlCache.current.delete(file);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveKey]);
  useEffect(() => {
    const cache = urlCache.current;
    return () => {
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
    };
  }, []);

  const [failed, setFailed] = useState<Set<string>>(new Set());
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const replaceInput = useRef<HTMLInputElement | null>(null);
  const replaceIndex = useRef<number>(0);

  const emitItems = (next: FileFieldItem[]) => {
    if (single && emit !== "array") onChange?.(next[0] ?? null);
    else onChange?.(next);
  };

  /** validate, returning only acceptable files; reports problems inline + toast */
  const accept = (files: File[]): File[] => {
    const ok: File[] = [];
    let firstProblem: string | null = null;
    for (const f of files) {
      const problem = validateImageFile(f);
      if (problem) {
        firstProblem = firstProblem ?? problem;
        notify.warning(problem);
      } else ok.push(f);
    }
    setError(firstProblem);
    return ok;
  };

  const addFiles = (files: File[]) => {
    const images = accept(files);
    if (images.length === 0) return;
    const fresh: FileFieldItem[] = images.map((file, i) => ({
      uid: newUid(i),
      name: file.name,
      originFileObj: file,
    }));
    if (single) {
      emitItems([fresh[0]]); // replaces the current image
      return;
    }
    const room = maxCount - items.length;
    if (room <= 0) {
      const m = `You can add up to ${maxCount} images.`;
      setError(m);
      notify.warning(m);
      return;
    }
    if (fresh.length > room) notify.warning(`Only ${room} more image(s) fit — extra files were skipped.`);
    emitItems([...items, ...fresh.slice(0, room)]);
  };

  const replaceAt = (index: number, files: File[]) => {
    const images = accept(files);
    if (!images.length) return;
    const file = images[0];
    const next = [...items];
    next[index] = { uid: newUid(index), name: file.name, originFileObj: file };
    emitItems(next);
  };

  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    emitItems(next);
  };
  const remove = (index: number) => {
    setError(null);
    emitItems(items.filter((_, i) => i !== index));
  };
  const openReplace = (index: number) => {
    replaceIndex.current = index;
    replaceInput.current?.click();
  };

  const hidden = (
    <input
      ref={replaceInput}
      type="file"
      hidden
      accept={IMAGE_ACCEPT}
      disabled={disabled}
      data-testid="image-replace-input"
      onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (f) replaceAt(replaceIndex.current, [f]);
      }}
    />
  );

  const statusOf = (item: FileFieldItem) =>
    item.originFileObj ? (
      <span className="inline-flex items-center gap-1 text-amber-600">
        <ClockCircleOutlined aria-hidden="true" /> Ready · {formatFileSize(item.originFileObj.size)} · uploads when you save
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 text-green-600">
        <CheckCircleFilled aria-hidden="true" /> Saved image
      </span>
    );

  const errorLine = (
    <div aria-live="polite" className="min-h-[1.25rem] text-xs">
      {error && (
        <span role="alert" className="inline-flex items-center gap-1 text-badge-discount">
          <CloseCircleFilled aria-hidden="true" /> {error}
        </span>
      )}
    </div>
  );

  // ---------------- single ----------------
  if (single) {
    const item = items[0];
    const src = item ? previewFor(item) : undefined;
    const broken = !!item && (failed.has(item.uid) || !src);
    const aspect = specAspectCss(s);
    return (
      <div className="space-y-2">
        {item ? (
          <div className="overflow-hidden rounded-lg border border-border-subtle bg-surface-muted">
            <div className="mx-auto flex w-full items-center justify-center" style={{ aspectRatio: aspect, maxHeight: 260 }}>
              {broken ? (
                <div className="p-4 text-center text-xs text-text-muted">Preview unavailable</div>
              ) : (
                <img
                  src={src}
                  alt={`${name} preview`}
                  className={`h-full w-full ${contain || !aspect ? "object-contain" : "object-cover"}`}
                  style={aspect ? undefined : { maxHeight: 260 }}
                  onError={() => setFailed((f) => new Set(f).add(item.uid))}
                />
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle bg-white px-2 py-1.5">
              <Button size="small" icon={<SwapOutlined />} disabled={disabled} onClick={() => openReplace(0)}>
                Replace
              </Button>
              {(allowRemove || item.originFileObj) && (
                <Button size="small" danger icon={<DeleteOutlined />} disabled={disabled} onClick={() => remove(0)}>
                  Remove
                </Button>
              )}
              <span className="min-w-0 flex-1 truncate text-xs">{statusOf(item)}</span>
              {hidden}
            </div>
          </div>
        ) : (
          <ImageDropArea
            onFiles={(f) => addFiles(f)}
            disabled={disabled}
            title={`Click or drag ${name.toLowerCase()} here`}
          />
        )}
        {errorLine}
        <ImageSpecHint spec={spec} />
      </div>
    );
  }

  // ---------------- multi ----------------
  return (
    <div className="space-y-3">
      <ImageDropArea
        multiple
        compact={items.length > 0}
        disabled={disabled || items.length >= maxCount}
        onFiles={addFiles}
        title={items.length >= maxCount ? `Limit reached (${maxCount} images)` : "Click or drag images here"}
        hint={`${items.length} / ${maxCount} images${items.length > 1 ? " · drag thumbnails to reorder" : ""}`}
      />
      {errorLine}
      {items.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {items.map((item, index) => {
            const src = previewFor(item);
            const broken = failed.has(item.uid) || !src;
            return (
              <li
                key={item.uid}
                draggable={!disabled && items.length > 1}
                onDragStart={() => setDragIndex(index)}
                onDragOver={(e) => {
                  if (dragIndex === null) return;
                  e.preventDefault();
                  if (overIndex !== index) setOverIndex(index);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragIndex !== null) move(dragIndex, index);
                  setDragIndex(null);
                  setOverIndex(null);
                }}
                onDragEnd={() => {
                  setDragIndex(null);
                  setOverIndex(null);
                }}
                className={`group relative overflow-hidden rounded-lg border bg-surface-bg ${
                  overIndex === index && dragIndex !== index ? "border-primary ring-2 ring-primary/20" : "border-border-subtle"
                } ${dragIndex === index ? "opacity-50" : ""} ${items.length > 1 ? "cursor-grab" : ""}`}
              >
                <div className="aspect-square w-full">
                  {broken ? (
                    <div className="flex h-full w-full items-center justify-center p-2 text-center text-xs text-text-muted">
                      Preview unavailable
                    </div>
                  ) : (
                    <img
                      src={src}
                      alt={item.name}
                      draggable={false}
                      className="h-full w-full object-cover"
                      onError={() => setFailed((f) => new Set(f).add(item.uid))}
                    />
                  )}
                </div>
                <span className="absolute left-1.5 top-1.5 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-white">
                  {index === 0 ? "Main · 1" : index + 1}
                </span>
                <span
                  className={`absolute right-1.5 top-1.5 rounded px-1.5 py-0.5 text-[10px] font-medium text-white ${
                    item.originFileObj ? "bg-amber-500" : "bg-green-600"
                  }`}
                >
                  {item.originFileObj ? "New" : "Saved"}
                </span>
                <div className="flex items-center justify-between gap-1 border-t border-border-subtle bg-white px-1 py-1">
                  <div className="flex gap-1">
                    <button
                      type="button"
                      aria-label="Move earlier"
                      disabled={disabled || index === 0}
                      onClick={() => move(index, index - 1)}
                      className="rounded px-1.5 py-0.5 text-xs hover:bg-surface-muted disabled:opacity-30"
                    >
                      <ArrowLeftOutlined />
                    </button>
                    <button
                      type="button"
                      aria-label="Move later"
                      disabled={disabled || index === items.length - 1}
                      onClick={() => move(index, index + 1)}
                      className="rounded px-1.5 py-0.5 text-xs hover:bg-surface-muted disabled:opacity-30"
                    >
                      <ArrowRightOutlined />
                    </button>
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      aria-label={`Replace ${item.name}`}
                      disabled={disabled}
                      onClick={() => openReplace(index)}
                      className="rounded px-1.5 py-0.5 text-xs hover:bg-surface-muted disabled:opacity-30"
                    >
                      <SwapOutlined />
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${item.name}`}
                      disabled={disabled}
                      onClick={() => remove(index)}
                      className="rounded px-1.5 py-0.5 text-xs text-badge-discount hover:bg-surface-muted disabled:opacity-30"
                    >
                      <DeleteOutlined />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {hidden}
      <ImageSpecHint spec={spec} />
    </div>
  );
}
