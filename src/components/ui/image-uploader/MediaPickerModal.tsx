/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
"use client";

import { useMemo, useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Alert, Button, Input, Modal, Select, Spin } from "antd";
import { CheckCircleFilled } from "@ant-design/icons";
import {
  fetchCloudinaryAssets,
  fetchCloudinaryFolders,
  type CloudinaryAssetItem,
} from "@/services/mediaService";
import { useDebounce } from "@/hooks/useDebounce";

const PAGE_SIZE = 24;
const FORMATS = ["jpg", "png", "webp", "gif", "avif"];

const formatBytes = (n?: number) => {
  if (!n) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
};

interface Props {
  open: boolean;
  onClose: () => void;
  /** called with the asset's HTTPS URL (the same value an upload would have stored) */
  onSelect: (url: string, asset: CloudinaryAssetItem) => void;
  title?: string;
}

// Browse / search / filter the Media Center library and pick one existing image. Read-only: it never changes or
// deletes anything, and it loads cursor-based pages so a large library stays fast. Requires media.view (the API
// enforces it; callers also hide the entry point without it).
export default function MediaPickerModal({ open, onClose, onSelect, title = "Choose from Media Center" }: Props) {
  const [search, setSearch] = useState("");
  const [folder, setFolder] = useState<string | undefined>();
  const [format, setFormat] = useState<string | undefined>();
  const [selected, setSelected] = useState<CloudinaryAssetItem | null>(null);
  const debounced = useDebounce(search, 350);

  const assets = useInfiniteQuery({
    queryKey: ["media-picker-assets", debounced, folder, format],
    queryFn: ({ pageParam }) =>
      fetchCloudinaryAssets({ q: debounced || undefined, folder, format, cursor: pageParam, limit: PAGE_SIZE }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last: any) => (last?.data?.meta?.nextCursor as string | null) ?? undefined,
    enabled: open,
  });
  const { data: foldersRes } = useQuery({
    queryKey: ["cloudinary-folders"],
    queryFn: fetchCloudinaryFolders,
    enabled: open,
    staleTime: 60_000,
  });
  const folders: { path: string; depth: number }[] = foldersRes?.data?.data ?? [];

  const items: CloudinaryAssetItem[] = useMemo(
    () => (assets.data?.pages ?? []).flatMap((p: any) => p?.data?.data ?? []),
    [assets.data],
  );
  const message = (assets.error as any)?.response?.data?.message;

  const close = () => {
    setSelected(null);
    onClose();
  };
  const confirm = () => {
    const url = selected?.secureUrl || selected?.url;
    if (!selected || !url) return;
    onSelect(url, selected);
    close();
  };

  return (
    <Modal
      open={open}
      title={title}
      onCancel={close}
      width="min(960px, 96vw)"
      destroyOnHidden
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="min-w-0 truncate text-xs text-text-muted">
            {selected ? `Selected: ${selected.filename}` : "Click an image to select it"}
          </span>
          <div className="flex gap-2">
            <Button onClick={close}>Cancel</Button>
            <Button type="primary" disabled={!selected} onClick={confirm}>
              Use this image
            </Button>
          </div>
        </div>
      }
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Input
          allowClear
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by file name…"
          aria-label="Search media"
          className="w-full sm:max-w-xs"
        />
        <Select
          allowClear
          placeholder="All folders"
          className="w-full sm:w-48"
          value={folder}
          onChange={setFolder}
          options={folders.map((f) => ({ value: f.path, label: f.depth === 0 ? f.path : `↳ ${f.path}` }))}
        />
        <Select
          allowClear
          placeholder="All types"
          className="w-full sm:w-32"
          value={format}
          onChange={setFormat}
          options={FORMATS.map((f) => ({ value: f, label: f.toUpperCase() }))}
        />
      </div>

      {assets.isError ? (
        <Alert
          type="error"
          showIcon
          title="Couldn't load the Media Center"
          description={message || "Check your connection and permissions, then try again."}
          action={
            <Button size="small" onClick={() => assets.refetch()}>
              Retry
            </Button>
          }
        />
      ) : assets.isLoading ? (
        <div className="flex justify-center py-16">
          <Spin />
        </div>
      ) : items.length === 0 ? (
        <p className="py-12 text-center text-text-secondary/70">No images found.</p>
      ) : (
        <>
          <div
            role="listbox"
            aria-label="Media Center images"
            className="grid max-h-[60vh] grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-3 md:grid-cols-4"
          >
            {items.map((item) => {
              const on = selected?.publicId === item.publicId;
              return (
                <button
                  key={item.publicId}
                  type="button"
                  role="option"
                  aria-selected={on}
                  onClick={() => setSelected(item)}
                  onDoubleClick={() => {
                    setSelected(item);
                    onSelect(item.secureUrl || item.url, item);
                    close();
                  }}
                  className={`relative overflow-hidden rounded-lg border bg-surface-bg text-left transition focus-visible:outline-2 focus-visible:outline-primary ${
                    on ? "border-primary ring-2 ring-primary" : "border-border-subtle hover:border-primary"
                  }`}
                >
                  <img src={item.thumbUrl} alt={item.filename} loading="lazy" className="h-28 w-full object-cover" />
                  {on && (
                    <CheckCircleFilled
                      aria-hidden="true"
                      className="absolute right-1.5 top-1.5 rounded-full bg-white text-lg text-primary"
                    />
                  )}
                  <div className="p-1.5">
                    <p className="truncate text-xs font-medium text-text-secondary" title={item.filename}>
                      {item.filename}
                    </p>
                    <p className="truncate text-[11px] text-text-muted">
                      {item.format?.toUpperCase()}
                      {item.width && item.height ? ` · ${item.width}×${item.height}` : ""}
                      {item.bytes ? ` · ${formatBytes(item.bytes)}` : ""}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex justify-center">
            {assets.hasNextPage ? (
              <Button loading={assets.isFetchingNextPage} onClick={() => assets.fetchNextPage()}>
                Load more
              </Button>
            ) : (
              <span className="text-xs text-text-muted">End of results</span>
            )}
          </div>
        </>
      )}
    </Modal>
  );
}
