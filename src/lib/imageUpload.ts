import { Upload } from "antd";
import toast from "react-hot-toast";

// Shared client-side checks for every admin image uploader. These mirror what
// the backend already enforces (Media Center: JPEG/PNG/WebP/AVIF/GIF, 5 MB —
// media.maxFileSizeMb) so users get an instant, readable message instead of a
// failed request. The backend remains the authority and re-validates.
export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
] as const;

export const IMAGE_ACCEPT = ALLOWED_IMAGE_TYPES.join(",");
export const MAX_IMAGE_MB = 5;
export const MAX_IMAGE_BYTES = MAX_IMAGE_MB * 1024 * 1024;
export const IMAGE_FORMAT_HINT = `JPG, PNG, WebP, AVIF or GIF · up to ${MAX_IMAGE_MB} MB`;

/** Returns a user-facing error message, or null when the file is acceptable. */
export function validateImageFile(file: {
  name?: string;
  type?: string;
  size?: number;
}): string | null {
  const label = file.name ? `"${file.name}"` : "This file";
  if (!file.type || !(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return `${label} is not a supported image. Use JPG, PNG, WebP, AVIF or GIF.`;
  }
  if (!file.size) return `${label} is empty.`;
  if (file.size > MAX_IMAGE_BYTES) {
    return `${label} is larger than ${MAX_IMAGE_MB} MB.`;
  }
  return null;
}

/**
 * antd `beforeUpload` for uploaders that keep the file until the form is
 * submitted: invalid files are rejected with a toast and never enter the list;
 * valid files stay local (`false` = do not auto-upload).
 */
export function imageBeforeUpload(file: File): false | string {
  const problem = validateImageFile(file);
  if (problem) {
    toast.error(problem);
    return Upload.LIST_IGNORE;
  }
  return false;
}

/** Readable message for a failed upload request (axios error, Error or unknown). */
export function imageUploadErrorMessage(err: unknown, fallback = "Failed to upload image"): string {
  const e = err as {
    response?: { status?: number; data?: { message?: unknown } };
    message?: string;
    code?: string;
  };
  const status = e?.response?.status;
  if (status === 413) return `The image is larger than ${MAX_IMAGE_MB} MB.`;
  const msg = e?.response?.data?.message;
  if (Array.isArray(msg) && msg.length) return String(msg[0]);
  if (typeof msg === "string" && msg) return msg;
  if (!e?.response && (e?.code === "ERR_NETWORK" || e?.message === "Network Error")) {
    return "Network error — check your connection and try again.";
  }
  return fallback;
}

/** "1.4 MB" / "320 KB" */
export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
