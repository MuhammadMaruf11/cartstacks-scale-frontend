/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Input, Progress } from "antd";
import {
  CheckCircleFilled,
  CloseCircleFilled,
  DeleteOutlined,
  PictureOutlined,
  ReloadOutlined,
  SwapOutlined,
} from "@ant-design/icons";
import { notify } from "@/lib/notify";
import { mediaService } from "@/services/mediaService";
import { usePermissions } from "@/hooks/usePermissions";
import {
  IMAGE_ACCEPT,
  formatFileSize,
  imageUploadErrorMessage,
  validateImageFile,
} from "@/lib/imageUpload";
import { PREVIEW_MAX_HEIGHT, previewFrameStyle, resolveImageSpec, specAspectCss, type ImageSpec, type ImageSpecKey } from "@/lib/imageSpecs";
import ImageDropArea from "./ImageDropArea";
import ImageSpecHint from "./ImageSpecHint";
import MediaPickerModal from "./MediaPickerModal";

type Status = "idle" | "uploading" | "success" | "error";

export interface ImageUploadFieldProps {
  /** saved image URL (the value stored by the form) */
  value?: string | null;
  onChange?: (url: string | undefined) => void;
  /** Media-module folder — unchanged from each field's previous folder */
  folder: string;
  /** purpose key (or custom spec) driving the "Recommended size / ratio" hint */
  spec?: ImageSpecKey | ImageSpec;
  /** names the field in messages, e.g. "Header logo" */
  label?: string;
  disabled?: boolean;
  /** single-row layout for tables/option editors */
  compact?: boolean;
  /** also show a text box so a URL can be pasted (shops, brands, SEO) */
  allowUrl?: boolean;
  urlPlaceholder?: string;
  /** keep the preview contained (logos) instead of cropped */
  contain?: boolean;
  /** value emitted by Remove (default undefined; forms that PATCH use "" so the saved image is really cleared) */
  emptyValue?: string;
  /** hide the built-in hint when the parent renders its own (rare) */
  hideHint?: boolean;
  /** show "Choose from Media Center" (needs the media.view permission; default on) */
  allowLibrary?: boolean;
}

// INSTANT-UPLOAD image field: picks a file, uploads it through the existing
// Media module (mediaService.upload → Cloudinary), and stores the returned
// URL in the form. Preview, progress, success/error, replace and remove are
// handled here so every admin screen looks and behaves the same.
export default function ImageUploadField({
  value,
  onChange,
  folder,
  spec,
  label,
  disabled = false,
  compact = false,
  allowUrl = false,
  urlPlaceholder = "https://… or upload",
  contain = false,
  hideHint = false,
  emptyValue,
  allowLibrary = true,
}: ImageUploadFieldProps) {
  const s = resolveImageSpec(spec);
  const name = label || s.label;
  const [status, setStatus] = useState<Status>("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);
  const lastFile = useRef<File | null>(null);
  const busyRef = useRef(false);
  const mounted = useRef(true);
  const replaceInput = useRef<HTMLInputElement | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const { hasPermission } = usePermissions();
  const canPick = allowLibrary && hasPermission("media.view");

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (!localPreview) return;
    return () => URL.revokeObjectURL(localPreview);
  }, [localPreview]);
  useEffect(() => setBroken(false), [value]);

  const uploading = status === "uploading";
  const blocked = disabled || uploading;

  const start = async (file: File) => {
    if (busyRef.current) return; // one upload at a time
    const problem = validateImageFile(file);
    if (problem) {
      setStatus("error");
      setError(problem);
      notify.error(problem);
      return;
    }
    busyRef.current = true;
    lastFile.current = file;
    setError(null);
    setProgress(0);
    setLocalPreview(URL.createObjectURL(file));
    setStatus("uploading");
    try {
      const body = await mediaService.upload(file, folder, (p: number) => {
        if (mounted.current) setProgress(p);
      });
      const media = body?.data ?? body;
      const url: string | undefined = media?.secureUrl || media?.url;
      if (!url) throw new Error("Upload did not return a URL");
      if (!mounted.current) {
        onChange?.(url);
        return;
      }
      setProgress(100);
      setStatus("success");
      setLocalPreview(null);
      onChange?.(url);
      notify.success(`${name} uploaded successfully.`);
    } catch (err) {
      if (!mounted.current) return;
      const msg = imageUploadErrorMessage(err, `Failed to upload ${name.toLowerCase()}`);
      setStatus("error");
      setError(msg);
      setLocalPreview(null); // a failed file must not look uploaded
      notify.error(msg);
    } finally {
      busyRef.current = false;
    }
  };

  // An existing Media Center image: nothing is uploaded or copied, the form just stores its URL.
  const pick = (url: string) => {
    setStatus("idle");
    setError(null);
    setLocalPreview(null);
    lastFile.current = null;
    onChange?.(url);
    notify.success(`${name} selected from the Media Center.`);
  };

  const remove = () => {
    if (blocked) return;
    setStatus("idle");
    setError(null);
    setLocalPreview(null);
    lastFile.current = null;
    onChange?.(emptyValue);
  };

  const preview = localPreview || (value && !broken ? value : null);
  const frameStyle = { aspectRatio: specAspectCss(s) };

  const statusLine = (
    <div aria-live="polite" className="min-h-[1.25rem] text-xs">
      {status === "uploading" && (
        <div className="flex items-center gap-2">
          <Progress percent={progress} size="small" className="!m-0 flex-1" />
          <span className="text-text-muted">Uploading…</span>
        </div>
      )}
      {status === "success" && (
        <span className="inline-flex items-center gap-1 text-green-600">
          <CheckCircleFilled aria-hidden="true" /> Uploaded
          {lastFile.current ? ` · ${formatFileSize(lastFile.current.size)}` : ""}
        </span>
      )}
      {status === "error" && error && (
        <span role="alert" className="inline-flex flex-wrap items-center gap-x-2 text-badge-discount">
          <span className="inline-flex items-center gap-1">
            <CloseCircleFilled aria-hidden="true" /> {error}
          </span>
          {lastFile.current && !validateImageFile(lastFile.current) && (
            <button
              type="button"
              className="inline-flex items-center gap-1 font-medium underline"
              onClick={() => lastFile.current && start(lastFile.current)}
            >
              <ReloadOutlined aria-hidden="true" /> Retry
            </button>
          )}
        </span>
      )}
    </div>
  );

  const hiddenInput = (
    <ImageHiddenInput inputRef={replaceInput} disabled={blocked} onFile={start} />
  );
  const picker = canPick ? (
    <MediaPickerModal open={pickerOpen} onClose={() => setPickerOpen(false)} onSelect={pick} />
  ) : null;

  // ---------- compact (single row) ----------
  if (compact) {
    return (
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          {preview ? (
            <img
              src={preview}
              alt={`${name} preview`}
              className="h-8 w-8 shrink-0 rounded border border-border-subtle object-cover"
              onError={() => setBroken(true)}
            />
          ) : null}
          {allowUrl ? (
            <Input
              value={value ?? ""}
              disabled={disabled}
              onChange={(e) => onChange?.(e.target.value || undefined)}
              placeholder={urlPlaceholder}
              className="min-w-0 flex-1"
              aria-label={`${name} URL`}
            />
          ) : (
            <span className="min-w-0 flex-1 truncate text-xs text-text-muted">
              {value ? "Image set" : "No image"}
            </span>
          )}
          <Button
            icon={<SwapOutlined />}
            loading={uploading}
            disabled={disabled}
            onClick={() => replaceInput.current?.click()}
            aria-label={value ? `Replace ${name}` : `Upload ${name}`}
          >
            {value ? "Replace" : "Upload"}
          </Button>
          {canPick ? (
            <Button
              icon={<PictureOutlined />}
              disabled={blocked}
              onClick={() => setPickerOpen(true)}
              aria-label={`Choose ${name} from the Media Center`}
              title="Choose from Media Center"
            />
          ) : null}
          {value ? (
            <Button icon={<DeleteOutlined />} disabled={blocked} onClick={remove} aria-label={`Remove ${name}`} />
          ) : null}
          {hiddenInput}
        </div>
        {picker}
        {statusLine}
        {hideHint ? null : <ImageSpecHint spec={spec} compact />}
      </div>
    );
  }

  // ---------- full card ----------
  return (
    <div className="space-y-2">
      {preview ? (
        <div className="overflow-hidden rounded-lg border border-border-subtle bg-surface-muted">
          <div
            className="relative mx-auto flex w-full items-center justify-center"
            style={previewFrameStyle(spec)}
          >
            <img
              src={preview}
              alt={`${name} preview`}
              className={`h-full w-full ${contain ? "object-contain p-2" : "object-cover"}`}
              style={frameStyle.aspectRatio ? undefined : { maxHeight: PREVIEW_MAX_HEIGHT, objectFit: "contain" }}
              onError={() => setBroken(true)}
            />
            {uploading && <div className="absolute inset-0 bg-white/60" aria-hidden="true" />}
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle bg-white px-2 py-1.5">
            <Button size="small" icon={<SwapOutlined />} disabled={blocked} onClick={() => replaceInput.current?.click()}>
              Replace
            </Button>
            {canPick ? (
              <Button size="small" icon={<PictureOutlined />} disabled={blocked} onClick={() => setPickerOpen(true)}>
                Media Center
              </Button>
            ) : null}
            <Button size="small" danger icon={<DeleteOutlined />} disabled={blocked} onClick={remove}>
              Remove
            </Button>
            {hiddenInput}
          </div>
        </div>
      ) : (
        <ImageDropArea
          onFiles={(files) => start(files[0])}
          disabled={blocked}
          title={`Click or drag ${name.toLowerCase()} here to upload`}
        />
      )}
      {!preview && canPick ? (
        <Button size="small" icon={<PictureOutlined />} disabled={blocked} onClick={() => setPickerOpen(true)}>
          Choose from Media Center
        </Button>
      ) : null}
      {picker}
      {broken && value ? (
        <div className="text-xs text-text-muted">Preview unavailable for the saved image URL.</div>
      ) : null}
      {allowUrl && (
        <Input
          value={value ?? ""}
          disabled={disabled}
          onChange={(e) => onChange?.(e.target.value || undefined)}
          placeholder={urlPlaceholder}
          aria-label={`${name} URL`}
        />
      )}
      {statusLine}
      {hideHint ? null : <ImageSpecHint spec={spec} />}
    </div>
  );
}

// A hidden <input type=file> used by the "Replace" buttons.
function ImageHiddenInput({
  inputRef,
  disabled,
  onFile,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>;
  disabled: boolean;
  onFile: (f: File) => void;
}) {
  return (
    <input
      ref={inputRef}
      type="file"
      hidden
      accept={IMAGE_ACCEPT}
      disabled={disabled}
      data-testid="image-replace-input"
      onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (f) onFile(f);
      }}
    />
  );
}
