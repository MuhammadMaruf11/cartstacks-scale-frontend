import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";

// MEDIA CENTER FEATURE (see emergency audit, Part 27) — thin wrapper
// around the existing backend Media module (list/upload/delete of the
// existing Cloudinary-backed `Media` table). No new storage system.
export async function fetchMedia(params?: {
  page?: number;
  limit?: number;
  folder?: string;
  search?: string;
}) {
  const res = await clientApi.get(endpoints.media.list, { params });
  return res.data;
}

export async function uploadMedia(
  file: File,
  folder?: string,
  /** optional 0-100 upload progress callback (used by the shared image uploader) */
  onProgress?: (percent: number) => void,
) {
  const formData = new FormData();
  formData.append("file", file);
  const res = await clientApi.post(
    `${endpoints.media.upload}${folder ? `?folder=${encodeURIComponent(folder)}` : ""}`,
    formData,
    {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: onProgress
        ? (e) => {
            if (e.total) onProgress(Math.min(100, Math.round((e.loaded / e.total) * 100)));
          }
        : undefined,
    },
  );
  return res.data;
}

export async function deleteMedia(id: string, force = false) {
  const res = await clientApi.delete(endpoints.media.remove(id), {
    params: force ? { force: "true" } : undefined,
  });
  return res.data;
}

// ---------------------------------------------------------------------------
// MEDIA CENTER — Cloudinary-level asset management (see backend
// modules/media). The browser only ever talks to OUR API.
// ---------------------------------------------------------------------------
export interface CloudinaryAssetItem {
  publicId: string;
  assetId?: string;
  url: string;
  secureUrl: string;
  thumbUrl: string;
  format?: string;
  width?: number;
  height?: number;
  bytes?: number;
  folder: string;
  filename: string;
  createdAt?: string;
  /** recorded in the application's Media table? */
  registered: boolean;
  mediaId: string | null;
}

export interface CloudinaryAssetDetail extends Partial<CloudinaryAssetItem> {
  publicId: string;
  /** where the asset is used (empty = unused) */
  references?: string[];
  /** present when the Media table has a record but Cloudinary no longer has the file */
  missingInCloudinary?: boolean;
}

export async function fetchCloudinaryAssets(params: {
  q?: string;
  folder?: string;
  format?: string;
  cursor?: string;
  limit?: number;
}) {
  const res = await clientApi.get(endpoints.media.cloudinaryAssets, { params });
  return res.data;
}

export async function fetchCloudinaryFolders() {
  const res = await clientApi.get(endpoints.media.cloudinaryFolders);
  return res.data;
}

export async function fetchCloudinaryAsset(publicId: string) {
  const res = await clientApi.get(endpoints.media.cloudinaryAsset, { params: { publicId } });
  return res.data;
}

export async function registerCloudinaryAsset(publicId: string) {
  const res = await clientApi.post(endpoints.media.cloudinaryRegister, null, { params: { publicId } });
  return res.data;
}

export async function replaceCloudinaryAsset(publicId: string, file: File) {
  const formData = new FormData();
  formData.append("file", file);
  const res = await clientApi.post(endpoints.media.cloudinaryReplace, formData, {
    params: { publicId },
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
}

export async function deleteCloudinaryAsset(publicId: string, force = false) {
  const res = await clientApi.delete(endpoints.media.cloudinaryAsset, {
    params: { publicId, ...(force ? { force: "true" } : {}) },
  });
  return res.data;
}

// ---------------------------------------------------------------------------
// PHASE 02 — YouTube link preview (metadata + availability only; nothing is downloaded or re-hosted).
// ---------------------------------------------------------------------------
export type YoutubeAvailability = "available" | "unavailable" | "embedding_disabled" | "unknown";
export interface YoutubePreview {
  id: string;
  watchUrl: string;
  embedUrl: string;
  thumbnailUrl: string;
  status: YoutubeAvailability;
  title: string | null;
  author: string | null;
}

export async function fetchYoutubePreview(url: string, signal?: AbortSignal): Promise<YoutubePreview> {
  const res = await clientApi.get(endpoints.media.youtubePreview, { params: { url }, signal });
  const body = res.data;
  // the API envelope wraps the controller's `{ data }` once more
  return (body?.data?.data ?? body?.data ?? body) as YoutubePreview;
}

// নতুন করে mediaService অবজেক্ট যুক্ত করা হলো যাতে কোডের অন্য কোথাও ভাঙন না ধরে
export const mediaService = {
  fetch: fetchMedia,
  upload: uploadMedia,
  delete: deleteMedia,
};
