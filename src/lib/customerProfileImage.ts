// MINI PHASE 00E2: customer profile image - pure helpers (no React / antd / axios imports, so they run under plain node:test).
// Mirrors the backend contract of 00E1: POST /v1/users/me/image, multipart field "file", JPEG/PNG/WebP/AVIF/GIF, 5 MB.
// The same limits as lib/imageUpload.ts (kept in sync by a test). The backend stays authoritative and re-validates.

export const PROFILE_IMAGE_FIELD = "file";
export const PROFILE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"] as const;
export const PROFILE_IMAGE_ACCEPT = PROFILE_IMAGE_TYPES.join(",");
export const PROFILE_IMAGE_MAX_MB = 5;
export const PROFILE_IMAGE_MAX_BYTES = PROFILE_IMAGE_MAX_MB * 1024 * 1024;
export const PROFILE_IMAGE_HINT = `JPG, PNG, WebP, AVIF or GIF · up to ${PROFILE_IMAGE_MAX_MB} MB`;

/** User-facing message, or null when the file may be uploaded. */
export function validateProfileImage(file: { name?: string; type?: string; size?: number } | null | undefined): string | null {
  if (!file) return "Choose an image first.";
  const label = file.name ? `"${file.name}"` : "This file";
  if (!file.type || !(PROFILE_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return `${label} is not a supported image. Use JPG, PNG, WebP, AVIF or GIF.`;
  }
  if (!file.size) return `${label} is empty.`;
  if (file.size > PROFILE_IMAGE_MAX_BYTES) return `${label} is larger than ${PROFILE_IMAGE_MAX_MB} MB.`;
  return null;
}

export function buildProfileImageFormData(file: Blob, fileName?: string): FormData {
  const fd = new FormData();
  if (fileName) fd.append(PROFILE_IMAGE_FIELD, file, fileName);
  else fd.append(PROFILE_IMAGE_FIELD, file);
  return fd;
}

type PostClient = { post: (url: string, body: FormData, config?: { headers?: Record<string, string> }) => Promise<{ data: unknown }> };

/** The upload request. Always the signed-in customer's own image: there is no user id anywhere in the URL or body. */
export async function postProfileImage(client: PostClient, url: string, file: File) {
  const { data } = await client.post(url, buildProfileImageFormData(file, file.name), {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

type Profile = Record<string, unknown>;
const unwrap = (r: unknown): Profile | null => {
  const o = r as { data?: unknown } | null | undefined;
  const inner = (o && typeof o === "object" && "data" in o ? o.data : r) as Profile | null | undefined;
  return inner && typeof inner === "object" ? inner : null;
};

/** The image URL in an upload / profile response (`{ data: profile }` or a bare profile), or null. */
export function imageFromResponse(response: unknown): string | null {
  const image = unwrap(response)?.image;
  return typeof image === "string" && image ? image : null;
}

/**
 * Next value of the cached ["account","profile"] query after a successful upload: keeps the cached response shape
 * (`{ data: profile }` or bare) and every other field exactly as cached; only `image` (and anything else the server
 * returned for the profile) is refreshed. Returns the old cache untouched if the response carries no image URL.
 */
export function withUploadedImage<T>(cached: T, response: unknown): T {
  const image = imageFromResponse(response);
  if (!image) return cached;
  const fresh = unwrap(response) ?? {};
  const wrapped = !!cached && typeof cached === "object" && "data" in (cached as object) && typeof (cached as { data?: unknown }).data === "object";
  if (wrapped) {
    const c = cached as unknown as { data: Profile };
    return { ...c, data: { ...c.data, ...fresh, image } } as unknown as T;
  }
  return { ...((cached as Profile) ?? {}), ...fresh, image } as unknown as T;
}

/** Readable message for a failed upload (backend message first; 413 / 401 / 403 / network handled). */
export function profileImageErrorMessage(err: unknown, fallback = "Failed to upload your profile image. Please try again."): string {
  const e = err as { response?: { status?: number; data?: { message?: unknown } }; message?: string; code?: string };
  const status = e?.response?.status;
  if (status === 413) return `The image is larger than ${PROFILE_IMAGE_MAX_MB} MB.`;
  if (status === 401) return "Your session has expired. Please sign in again.";
  if (status === 403) return "You can only change your own profile image.";
  if (status === 429) return "Too many attempts. Please wait a minute and try again.";
  const msg = e?.response?.data?.message;
  if (Array.isArray(msg) && msg.length) return String(msg[0]);
  if (typeof msg === "string" && msg) return msg;
  if (!e?.response && (e?.code === "ERR_NETWORK" || e?.message === "Network Error")) {
    return "Network error — check your connection and try again.";
  }
  return fallback;
}

export function formatProfileImageSize(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
