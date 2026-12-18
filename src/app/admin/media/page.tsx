/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element */
"use client";

import { useMemo, useState } from "react";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Input, Select, Spin, Tag } from "antd";
import { CgSearch } from "react-icons/cg";
import { MdUpload } from "react-icons/md";
import {
  CloudinaryAssetItem,
  fetchCloudinaryAssets,
  fetchCloudinaryFolders,
} from "@/services/mediaService";
import { useDebounce } from "@/hooks/useDebounce";
import { usePermissions } from "@/hooks/usePermissions";
import MediaAssetDrawer, { formatBytes } from "./_components/MediaAssetDrawer";
import MediaUploadModal from "./_components/MediaUploadModal";

const PAGE_SIZE = 30;
const FORMATS = ["jpg", "png", "webp", "gif", "avif"];

// MEDIA CENTER — manages the images stored in the configured Cloudinary
// account (within the folders the backend allows), not just rows of the
// application's Media table. Assets are loaded page by page (cursor based);
// each one is flagged Registered / Not registered against the Media table.
export default function MediaCenterPage() {
  const [search, setSearch] = useState("");
  const [folder, setFolder] = useState<string | undefined>();
  const [format, setFormat] = useState<string | undefined>();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [active, setActive] = useState<CloudinaryAssetItem | null>(null);
  const debounced = useDebounce(search, 350);
  const queryClient = useQueryClient();
  const { hasPermission, isLoading: permsLoading } = usePermissions();

  const canView = hasPermission("media.view");
  const canUpload = hasPermission("media.upload");
  const canUpdate = hasPermission("media.update");
  const canDelete = hasPermission("media.delete");
  const canForceDelete = hasPermission("media.force_delete");

  const assets = useInfiniteQuery({
    queryKey: ["cloudinary-assets", debounced, folder, format],
    queryFn: ({ pageParam }) =>
      fetchCloudinaryAssets({
        q: debounced || undefined,
        folder,
        format,
        cursor: pageParam,
        limit: PAGE_SIZE,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last: any) => (last?.data?.meta?.nextCursor as string | null) ?? undefined,
    enabled: canView,
  });

  const { data: foldersRes } = useQuery({
    queryKey: ["cloudinary-folders"],
    queryFn: fetchCloudinaryFolders,
    enabled: canView,
    staleTime: 60_000,
  });
  const folders: { path: string; name: string; depth: number }[] =
    foldersRes?.data?.data ?? [];

  const items: CloudinaryAssetItem[] = useMemo(
    () => (assets.data?.pages ?? []).flatMap((p: any) => p?.data?.data ?? []),
    [assets.data],
  );
  const firstMeta = (assets.data?.pages?.[0] as any)?.data?.meta;
  const total: number | null = firstMeta?.totalCount ?? null;
  const usingFallback = firstMeta?.source === "admin";

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["cloudinary-assets"] });
    queryClient.invalidateQueries({ queryKey: ["cloudinary-folders"] });
    queryClient.invalidateQueries({ queryKey: ["cloudinary-asset"] });
  };

  const errorMessage = (assets.error as any)?.response?.data?.message;

  if (!permsLoading && !canView) {
    return (
      <Alert
        type="warning"
        showIcon
        title="You don't have access to the Media Center"
        description="Ask an administrator to grant you the “Browse media” (media.view) permission."
      />
    );
  }

  return (
    <div>
      <div className="admin-page-header">

        <div className="min-w-0 flex-1">
          <h1 className="admin-page-title">Media Center</h1>
          <div className="admin-page-desc">
            Images stored in your Cloudinary account
            {total !== null ? ` · ${total} asset${total === 1 ? "" : "s"}` : ""}
          </div>
        </div>
        {canUpload && (
          <Button type="primary" icon={<MdUpload />} onClick={() => setUploadOpen(true)}>
            Upload images
          </Button>
        )}
      </div>

      <div className="admin-card">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <Input
            placeholder="Search by file name or ID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            prefix={<CgSearch className="mr-2 text-text-muted" />}
            allowClear
            size="large"
            className="w-full sm:max-w-md"
          />
          <Select
            allowClear
            size="large"
            placeholder="All folders"
            className="w-full sm:w-56"
            value={folder}
            onChange={setFolder}
            options={folders.map((f) => ({
              value: f.path,
              label: f.depth === 0 ? f.path : `↳ ${f.path}`,
            }))}
          />
          <Select
            allowClear
            size="large"
            placeholder="All types"
            className="w-full sm:w-36"
            value={format}
            onChange={setFormat}
            options={FORMATS.map((f) => ({ value: f, label: f.toUpperCase() }))}
          />
          <Button size="large" onClick={refresh}>
            Refresh
          </Button>
        </div>

        {usingFallback && (
          <Alert
            className="mb-4"
            type="info"
            showIcon
            title="Limited browsing mode"
            description="Cloudinary's Search API isn't available for this account, so results come from folder browsing: no newest-first ordering, and search/type filters only apply to the loaded page."
          />
        )}

        {assets.isError ? (
          <Alert
            type="error"
            showIcon
            title="Couldn't load assets from Cloudinary"
            description={errorMessage || "Check the Cloudinary credentials and try again."}
            action={<Button size="small" onClick={() => assets.refetch()}>Retry</Button>}
          />
        ) : assets.isLoading ? (
          <div className="flex justify-center py-16">
            <Spin size="large" />
          </div>
        ) : items.length === 0 ? (
          <p className="py-16 text-center text-text-secondary/70">
            No images found{debounced || folder || format ? " for these filters" : ""}.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {items.map((item) => (
                <button
                  key={item.publicId}
                  type="button"
                  onClick={() => setActive(item)}
                  className="group overflow-hidden rounded-lg border border-border-subtle bg-surface-bg text-left transition hover:border-primary hover:shadow"
                >
                  <div className="relative">
                    <img
                      src={item.thumbUrl}
                      alt={item.filename}
                      loading="lazy"
                      className="h-32 w-full object-cover"
                    />
                    <span className="absolute left-1.5 top-1.5">
                      {item.registered ? (
                        <Tag color="green" className="m-0 text-[10px]">Registered</Tag>
                      ) : (
                        <Tag color="orange" className="m-0 text-[10px]">Not registered</Tag>
                      )}
                    </span>
                  </div>
                  <div className="space-y-0.5 p-2">
                    <p className="truncate text-xs font-medium text-text-secondary" title={item.filename}>
                      {item.filename}
                    </p>
                    <p className="truncate text-[11px] text-text-secondary/70">
                      {item.format?.toUpperCase()}
                      {item.width && item.height ? ` · ${item.width}×${item.height}` : ""}
                      {item.bytes ? ` · ${formatBytes(item.bytes)}` : ""}
                    </p>
                    <p className="truncate text-[11px] text-text-muted" title={item.folder}>
                      {item.folder || "—"}
                      {item.createdAt ? ` · ${new Date(item.createdAt).toLocaleDateString()}` : ""}
                    </p>
                  </div>
                </button>
              ))}
            </div>

            <div className="mt-6 flex flex-col items-center gap-1">
              {assets.hasNextPage ? (
                <Button loading={assets.isFetchingNextPage} onClick={() => assets.fetchNextPage()}>
                  Load more
                </Button>
              ) : (
                <span className="text-xs text-text-muted">End of results</span>
              )}
              <span className="text-xs text-text-muted">
                Showing {items.length}
                {total !== null ? ` of ${total}` : ""}
              </span>
            </div>
          </>
        )}
      </div>

      <MediaUploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={refresh}
      />

      <MediaAssetDrawer
        asset={active}
        onClose={() => setActive(null)}
        onChanged={refresh}
        canUpdate={canUpdate}
        canDelete={canDelete}
        canForceDelete={canForceDelete}
      />
    </div>
  );
}
