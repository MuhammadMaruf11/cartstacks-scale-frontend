// Pure gallery-ordering logic for the Product Details page (no React, no DOM),
// so it can be unit-tested on its own. Uses ONLY real product data
// (videoUrl / thumbnail / gallery / variant image) — never invents media.
import { parseProductVideo, type ProductVideo } from "./productVideo";

export type GalleryItem =
  | { type: "video"; key: string; video: ProductVideo }
  | { type: "image"; key: string; src: string };

// next/image throws on malformed src, so only absolute http(s) URLs or
// root-relative paths count as "usable".
export function isUsableImage(src: unknown): src is string {
  if (typeof src !== "string") return false;
  const s = src.trim();
  return /^https?:\/\//i.test(s) || (s.startsWith("/") && !s.startsWith("//"));
}

// Order: 1) product video (any valid http(s) videoUrl — playable or link),
// 2) images in their existing order, de-duplicated. No video → images only.
export function buildGalleryItems(
  images: ReadonlyArray<unknown>,
  videoUrl?: string | null,
): GalleryItem[] {
  const items: GalleryItem[] = [];
  const video = parseProductVideo(videoUrl);
  if (video) items.push({ type: "video", key: "video", video });
  const seen = new Set<string>();
  for (const raw of images) {
    if (!isUsableImage(raw)) continue;
    const src = raw.trim();
    if (seen.has(src)) continue;
    seen.add(src);
    items.push({ type: "image", key: `img:${src}`, src });
  }
  return items;
}
