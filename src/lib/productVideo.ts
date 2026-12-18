// PRODUCT VIDEO (Prompt 5–6, hardened in Phase 02) — turns the admin-entered `videoUrl` into
// something the Product Details gallery can play safely. Only http(s) URLs
// are ever considered.
//
//  - youtube : watch / youtu.be / shorts / embed / live links → privacy-friendly
//              youtube-nocookie embed + the standard thumbnail. The iframe is
//              only created when the customer presses play. Every output URL is
//              BUILT from the validated 11-character id on a fixed host; nothing
//              from the pasted URL is reflected into an iframe.
//  - file    : direct .mp4/.webm/.ogg/.m4v/.mov or a Cloudinary /video/upload/
//              URL → native <video controls>.
//  - link    : any other valid URL (Vimeo, Facebook…) → shown as a plain
//              "Watch product video" link (no embed is attempted).
//
// A link on a YouTube host that does NOT name a valid video is rejected (null /
// "invalid") instead of degrading into a dead "Watch video" link. URLs carrying
// credentials (user:pass@) are never accepted. Mirrors backend
// src/common/utils/youtube.util.ts (same hosts, same id pattern, same limits).
export type ProductVideo =
  | { kind: "youtube"; id: string; embedUrl: string; thumbnail: string; watchUrl: string }
  | { kind: "file"; url: string }
  | { kind: "link"; url: string };

export const MAX_VIDEO_URL_LENGTH = 2048;

const YT_ID = /^[\w-]{11}$/;
const YT_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
]);
const YT_SHORT_HOSTS = new Set(["youtu.be", "www.youtu.be"]);

function toUrl(raw: unknown): URL | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value || value.length > MAX_VIDEO_URL_LENGTH) return null;
  let u: URL;
  try {
    u = new URL(value);
  } catch {
    return null;
  }
  return u.protocol === "https:" || u.protocol === "http:" ? u : null;
}

const hostOf = (u: URL) => u.hostname.toLowerCase().replace(/\.$/, "");

/** True when the URL points at a YouTube host, whether or not it names a valid video. */
export function isYoutubeHost(raw: unknown): boolean {
  const u = toUrl(raw);
  if (!u) return false;
  const h = hostOf(u);
  return YT_HOSTS.has(h) || YT_SHORT_HOSTS.has(h);
}

function youtubeId(u: URL): string | null {
  if (u.username || u.password || u.port) return null;
  const host = hostOf(u);
  if (YT_SHORT_HOSTS.has(host)) {
    const id = u.pathname.split("/").filter(Boolean)[0];
    return id && YT_ID.test(id) ? id : null;
  }
  if (!YT_HOSTS.has(host)) return null;
  const v = u.searchParams.get("v");
  if (v && YT_ID.test(v)) return v;
  const [kind, id] = u.pathname.split("/").filter(Boolean);
  if (["embed", "shorts", "live", "v"].includes(kind) && id && YT_ID.test(id)) return id;
  return null;
}

/** Extracts and validates the YouTube video id, or null. */
export function extractYoutubeId(raw: unknown): string | null {
  const u = toUrl(raw);
  return u ? youtubeId(u) : null;
}

export function youtubeVideo(id: string): Extract<ProductVideo, { kind: "youtube" }> {
  return {
    kind: "youtube",
    id,
    embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0&autoplay=1&playsinline=1`,
    thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    watchUrl: `https://www.youtube.com/watch?v=${id}`,
  };
}

export type VideoInputCheck =
  | { state: "empty" }
  | { state: "youtube"; video: Extract<ProductVideo, { kind: "youtube" }> }
  | { state: "file"; video: Extract<ProductVideo, { kind: "file" }> }
  | { state: "link"; video: Extract<ProductVideo, { kind: "link" }> }
  | { state: "invalid"; message: string };

/** Admin-input check with a readable message (also drives what the storefront will do with the value). */
export function checkVideoInput(raw?: string | null): VideoInputCheck {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return { state: "empty" };
  if (value.length > MAX_VIDEO_URL_LENGTH) {
    return { state: "invalid", message: `Video link is too long (max ${MAX_VIDEO_URL_LENGTH} characters).` };
  }
  const u = toUrl(value);
  if (!u) return { state: "invalid", message: "Enter a valid http(s) link, e.g. https://www.youtube.com/watch?v=…" };
  if (u.username || u.password) {
    return { state: "invalid", message: "The video link must not contain a username or password." };
  }
  if (isYoutubeHost(value)) {
    const id = youtubeId(u);
    if (!id) {
      return {
        state: "invalid",
        message:
          "This looks like a YouTube link but doesn't point to a single video. Use https://www.youtube.com/watch?v=VIDEO_ID or https://youtu.be/VIDEO_ID.",
      };
    }
    return { state: "youtube", video: youtubeVideo(id) };
  }
  if (/\.(mp4|webm|ogg|m4v|mov)$/i.test(u.pathname) || /\/video\/upload\//.test(u.pathname)) {
    return { state: "file", video: { kind: "file", url: u.toString() } };
  }
  return { state: "link", video: { kind: "link", url: u.toString() } };
}

export function parseProductVideo(raw?: string | null): ProductVideo | null {
  const c = checkVideoInput(raw);
  return c.state === "youtube" || c.state === "file" || c.state === "link" ? c.video : null;
}
