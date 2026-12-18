/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState } from "react";
import { Alert, Button, Input, Modal } from "antd";
import ImageDropArea from "@/components/ui/image-uploader/ImageDropArea";
import ImageSpecHint from "@/components/ui/image-uploader/ImageSpecHint";
import { validateImageFile } from "@/lib/imageUpload";
import { uploadMedia } from "@/services/mediaService";
import { formatBytes } from "./MediaAssetDrawer";

const ACCEPT = "image/jpeg,image/png,image/webp,image/avif,image/gif";

interface Props {
  open: boolean;
  onClose: () => void;
  /** called once after an upload run that stored at least one file */
  onUploaded: () => void;
}

interface Item {
  file: File;
  status: "ready" | "uploading" | "done" | "error";
  progress?: number;
  error?: string;
}

// Uploads one or more images to Cloudinary through the backend. New files are
// stored under "<base folder>/<folder>" (the same convention every upload flow
// uses) and recorded in the Media table.
export default function MediaUploadModal({ open, onClose, onUploaded }: Props) {
  const [items, setItems] = useState<Item[]>([]);
  const [folder, setFolder] = useState("media");
  const [running, setRunning] = useState(false);

  const reset = () => {
    setItems([]);
    setRunning(false);
  };

  const addFiles = (files: File[]) =>
    setItems((cur) => {
      const next = [...cur];
      for (const f of files) {
        if (next.some((x) => x.file.name === f.name && x.file.size === f.size)) continue;
        next.push(
          validateImageFile(f)
            ? { file: f, status: "error", error: validateImageFile(f) ?? "Invalid file" }
            : { file: f, status: "ready" },
        );
      }
      return next;
    });

  const run = async () => {
    setRunning(true);
    let stored = 0;
    // sequential: keeps the request size small and the error per file clear
    for (let i = 0; i < items.length; i++) {
      if (items[i].status !== "ready") continue;
      setItems((cur) => cur.map((x, k) => (k === i ? { ...x, status: "uploading" } : x)));
      try {
        await uploadMedia(items[i].file, folder.trim() || "media", (p) =>
          setItems((cur) => cur.map((x, k) => (k === i ? { ...x, progress: p } : x))),
        );
        stored++;
        setItems((cur) => cur.map((x, k) => (k === i ? { ...x, status: "done" } : x)));
      } catch (err: any) {
        const body = err?.response?.data;
        const msg = Array.isArray(body?.message) ? body.message.join(", ") : body?.message;
        setItems((cur) =>
          cur.map((x, k) => (k === i ? { ...x, status: "error", error: msg || "Upload failed" } : x)),
        );
      }
    }
    setRunning(false);
    if (stored > 0) onUploaded();
  };

  const ready = items.filter((i) => i.status === "ready").length;
  const allDone = items.length > 0 && items.every((i) => i.status === "done");

  return (
    <Modal
      open={open}
      title="Upload images"
      onCancel={() => {
        if (running) return;
        reset();
        onClose();
      }}
      footer={
        <div className="flex justify-end gap-2">
          <Button
            disabled={running}
            onClick={() => {
              reset();
              onClose();
            }}
          >
            {allDone ? "Close" : "Cancel"}
          </Button>
          <Button type="primary" loading={running} disabled={ready === 0} onClick={run}>
            Upload {ready > 0 ? `${ready} file${ready === 1 ? "" : "s"}` : ""}
          </Button>
        </div>
      }
      destroyOnHidden
    >
      <div className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-text-secondary">Folder</label>
          <Input
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
            placeholder="media"
            maxLength={60}
            disabled={running}
          />
          <p className="mt-1 text-xs text-text-muted">
            Created inside your Cloudinary base folder, e.g. <code>products</code>,{" "}
            <code>banners</code> or <code>media</code>. Letters, numbers, - _ and / only.
          </p>
        </div>

        <ImageDropArea
          multiple
          disabled={running}
          onFiles={addFiles}
          title="Click or drag images here"
        />
        <ImageSpecHint spec="media" />

        {items.length > 0 && (
          <ul className="max-h-56 space-y-1 overflow-y-auto">
            {items.map((it, i) => (
              <li
                key={`${it.file.name}-${i}`}
                className="flex items-center justify-between gap-3 rounded border border-border-subtle px-3 py-1.5 text-sm"
              >
                <span className="min-w-0 flex-1 truncate">
                  {it.file.name}{" "}
                  <span className="text-xs text-text-muted">({formatBytes(it.file.size)})</span>
                </span>
                <span
                  className={`shrink-0 text-xs ${
                    it.status === "done"
                      ? "text-tertiary"
                      : it.status === "error"
                        ? "text-badge-discount"
                        : "text-text-secondary/70"
                  }`}
                >
                  {it.status === "ready" && "Ready"}
                  {it.status === "uploading" && `Uploading… ${it.progress ?? 0}%`}
                  {it.status === "done" && "Uploaded"}
                  {it.status === "error" && (it.error ?? "Failed")}
                </span>
                {!running && it.status !== "done" && (
                  <button
                    type="button"
                    className="text-xs text-text-muted hover:text-badge-discount"
                    onClick={() => setItems((cur) => cur.filter((_, k) => k !== i))}
                    aria-label={`Remove ${it.file.name}`}
                  >
                    ✕
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        {allDone && <Alert type="success" showIcon title="All files uploaded." />}
      </div>
    </Modal>
  );
}
