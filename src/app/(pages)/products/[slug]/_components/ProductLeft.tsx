/* eslint-disable react-hooks/set-state-in-effect */
"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import WishlistButton from "@/components/ui/WishlistButton";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { buildGalleryItems, type GalleryItem } from "@/lib/productMedia";
import { edgeState, pageScrollLeft, revealScrollLeft } from "@/lib/thumbStrip";
import ProductVideoSlide from "./ProductVideoSlide";

const ICON = "h-5 w-5";
const Chevron = ({ dir }: { dir: "left" | "right" }) => (
  <svg
    viewBox="0 0 24 24"
    className={ICON}
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={dir === "left" ? "M15 18l-6-6 6-6" : "M9 18l6-6-6-6"} />
  </svg>
);
const PlayIcon = ({ className = "h-5 w-5" }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M8 5v14l11-7z" />
  </svg>
);

const navBtn =
  "absolute top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-border-subtle bg-white/95 text-text-secondary shadow-xs transition hover:bg-white hover:text-primary focus-visible:outline-2 focus-visible:outline-primary";

const isRemoteHttp = (src: string) => /^http:\/\//i.test(src);

function Lightbox({
  items,
  index,
  name,
  onClose,
  onIndex,
}: {
  items: Extract<GalleryItem, { type: "image" }>[];
  index: number;
  name: string;
  onClose: () => void;
  onIndex: (i: number) => void;
}) {
  useBodyScrollLock(true);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") onIndex((index + 1) % items.length);
      else if (e.key === "ArrowLeft")
        onIndex((index - 1 + items.length) % items.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, items.length, onClose, onIndex]);

  const item = items[index];
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${name} — enlarged image ${index + 1} of ${items.length}`}
      className="fixed inset-0 z-9999 flex items-center justify-center bg-black/85 p-3 sm:p-8"
      onClick={onClose}
    >
      <button
        ref={closeRef}
        type="button"
        onClick={onClose}
        aria-label="Close enlarged image"
        className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white text-xl font-bold text-primary shadow-md focus-visible:outline-2 focus-visible:outline-primary"
      >
        <span aria-hidden="true">×</span>
      </button>
      <div
        className="relative h-full w-full max-w-5xl"
        onClick={(e) => e.stopPropagation()}
      >
        <Image
          src={item.src}
          alt={`${name} — image ${index + 1}`}
          fill
          sizes="100vw"
          className="object-cover p-4 mt-[48.5px] xl:max-w-[85vw] lg:max-w-[75vw] max-h-[calc(100vh-97px)] absolute top-1/2! left-1/2! -translate-1/2!"
        />
      </div>
      {items.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous image"
            onClick={(e) => {
              e.stopPropagation();
              onIndex((index - 1 + items.length) % items.length);
            }}
            className={`${navBtn} xl:left-1/5 lg:left-1/11`}
          >
            <Chevron dir="left" />
          </button>
          <button
            type="button"
            aria-label="Next image"
            onClick={(e) => {
              e.stopPropagation();
              onIndex((index + 1) % items.length);
            }}
            className={`${navBtn} xl:right-1/5 lg:right-1/11`}
          >
            <Chevron dir="right" />
          </button>
        </>
      )}
    </div>
  );
}

export interface ProductLeftProps {
  images: string[];
  selectedImage?: string | null;
  productId?: string;
  productName?: string;
  videoUrl?: string | null;
}

export default function ProductLeft({
  images,
  selectedImage,
  productId,
  productName = "product",
  videoUrl,
}: ProductLeftProps) {
  const items = useMemo(
    () => buildGalleryItems(images, videoUrl),
    [images, videoUrl],
  );
  const [active, setActive] = useState(0);
  const [prevSelected, setPrevSelected] = useState(selectedImage);
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const [zoomOpen, setZoomOpen] = useState(false);

  // Hover & Click Zoom State
  const [zoomed, setZoomed] = useState(false);
  const [origin, setOrigin] = useState("50% 50%");

  const thumbRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Thumbnail carousel: every item is always reachable. The strip scrolls sideways with visible arrows (a hidden
  // scrollbar used to leave everything past the 7th thumbnail unreachable with a mouse).
  const stripRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ prev: false, next: false });
  const safeIndex = Math.min(active, Math.max(items.length - 1, 0));
  const reducedMotion = () =>
    typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  const updateEdges = useCallback(() => {
    const el = stripRef.current;
    if (!el) return;
    const next = edgeState(el);
    setEdges((e) => (e.prev === next.prev && e.next === next.next ? e : next));
  }, []);

  useEffect(() => {
    updateEdges();
    const el = stripRef.current;
    if (!el) return;
    window.addEventListener("resize", updateEdges);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateEdges) : null;
    ro?.observe(el);
    return () => {
      window.removeEventListener("resize", updateEdges);
      ro?.disconnect();
    };
  }, [updateEdges, items.length]);

  // Whatever changes the selection (thumbnail, main arrows, keyboard, variant image) keeps it visible.
  useEffect(() => {
    const el = stripRef.current;
    const btn = thumbRefs.current[safeIndex];
    if (!el || !btn) return;
    const left = revealScrollLeft(btn, el);
    if (left !== null) el.scrollTo({ left, behavior: reducedMotion() ? "auto" : "smooth" });
  }, [safeIndex, items.length]);

  const scrollStrip = (dir: -1 | 1) => {
    const el = stripRef.current;
    if (!el) return;
    el.scrollTo({ left: pageScrollLeft(dir, el), behavior: reducedMotion() ? "auto" : "smooth" });
  };

  if (selectedImage !== prevSelected) {
    setPrevSelected(selectedImage);
    const idx = items.findIndex(
      (i) => i.type === "image" && i.src === selectedImage?.trim(),
    );
    if (idx !== -1) {
      setActive(idx);
      setZoomed(false);
    }
  }

  if (items.length === 0) {
    return (
      <div className="lg:sticky lg:top-40">
        <div className="relative flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface-muted text-text-muted">
          <WishlistButton
            productId={productId}
            className="absolute right-3 top-3 z-10"
          />
          <svg
            viewBox="0 0 24 24"
            className="h-10 w-10"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <circle cx="9" cy="10" r="1.6" />
            <path d="M21 16l-5-5-8 8" />
          </svg>
          <p className="text-sm font-medium">No image available</p>
        </div>
      </div>
    );
  }

  const index = Math.min(active, items.length - 1);
  const current = items[index];
  const imageItems = items.filter(
    (i): i is Extract<GalleryItem, { type: "image" }> => i.type === "image",
  );
  const imageIndex =
    current.type === "image"
      ? imageItems.findIndex((i) => i.key === current.key)
      : -1;
  const label = (i: GalleryItem) =>
    i.type === "video"
      ? "Product video"
      : `Image ${imageItems.findIndex((x) => x.key === i.key) + 1} of ${imageItems.length}`;

  const go = (i: number) => {
    const next = (i + items.length) % items.length;
    setActive(next);
    setZoomed(false);
    return next;
  };
  const onThumbKey = (e: React.KeyboardEvent) => {
    const map: Record<string, number> = {
      ArrowRight: index + 1,
      ArrowDown: index + 1,
      ArrowLeft: index - 1,
      ArrowUp: index - 1,
      Home: 0,
      End: items.length - 1,
    };
    if (!(e.key in map)) return;
    e.preventDefault();
    thumbRefs.current[go(map[e.key])]?.focus();
  };

  return (
    <div className="min-w-0 lg:sticky lg:top-40">
      {/* main viewer */}
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-border-subtle bg-white shadow-xs">
        <WishlistButton
          productId={productId}
          className="absolute right-3 top-3 z-10"
        />

        {current.type === "video" ? (
          current.video.kind === "link" ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-secondary p-6 text-center text-white">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/15">
                <PlayIcon className="h-7 w-7" />
              </span>
              <p className="text-sm font-semibold">
                This product video opens on its own site.
              </p>
              <a
                href={current.video.url}
                target="_blank"
                rel="noopener noreferrer"
                className="hp-press rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white hover:bg-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Watch product video <span aria-hidden="true">↗</span>
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </div>
          ) : (
            <ProductVideoSlide
              key={current.key}
              video={current.video}
              title={productName}
            />
          )
        ) : failed[current.key] ? (
          <div
            role="img"
            aria-label="Image failed to load"
            className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-text-muted"
          >
            <p className="text-sm font-medium">
              This image couldn&apos;t be loaded.
            </p>
          </div>
        ) : (
          <>
            {!loaded[current.key] && (
              <div
                className="absolute inset-0 animate-pulse bg-surface-muted"
                aria-hidden="true"
              />
            )}

            {/* Click to Zoom & Mouse Move Viewer Button */}
            <button
              type="button"
              key={current.key}
              onClick={() => setZoomed((z) => !z)}
              onMouseMove={(e) => {
                if (!zoomed) return;
                const r = e.currentTarget.getBoundingClientRect();
                setOrigin(
                  `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`,
                );
              }}
              className={`relative block h-full w-full overflow-hidden focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-primary ${
                zoomed ? "cursor-zoom-out" : "cursor-zoom-in"
              }`}
              aria-label={zoomed ? "Zoom out" : "Click to zoom in on image"}
            >
              <Image
                src={current.src}
                alt={`${productName} — image ${imageIndex + 1} of ${imageItems.length}`}
                fill
                priority={index === 0}
                sizes="(min-width: 1024px) 50vw, 100vw"
                unoptimized={isRemoteHttp(current.src)}
                onLoad={() => setLoaded((s) => ({ ...s, [current.key]: true }))}
                onError={() =>
                  setFailed((s) => ({ ...s, [current.key]: true }))
                }
                style={{
                  transform: zoomed ? "scale(2)" : "scale(1)",
                  transformOrigin: origin,
                }}
                className="object-contain transition-transform duration-200"
                draggable={false}
              />
            </button>

            {loaded[current.key] && (
              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                aria-label="Enlarge image modal"
                title="Click to expand/lightbox"
                className="absolute bottom-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-border-subtle bg-white/95 text-text-secondary shadow-xs transition hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
              >
                <svg
                  viewBox="0 0 24 24"
                  className={ICON}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="M21 21l-4.3-4.3M11 8v6M8 11h6" />
                </svg>
              </button>
            )}
          </>
        )}

        {items.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous media"
              onClick={() => go(index - 1)}
              className={`${navBtn} left-3`}
            >
              <Chevron dir="left" />
            </button>
            <button
              type="button"
              aria-label="Next media"
              onClick={() => go(index + 1)}
              className={`${navBtn} right-3`}
            >
              <Chevron dir="right" />
            </button>
            <p
              aria-live="polite"
              className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white"
            >
              {index + 1} / {items.length}
            </p>
          </>
        )}
      </div>

      {/* thumbnails: ALL media (video + every image), a sideways carousel under the main viewer */}
      {items.length > 1 && (
        <div className="relative mt-3">
          <div
            ref={stripRef}
            role="group"
            aria-label={`Product media, ${items.length} items`}
            onKeyDown={onThumbKey}
            onScroll={updateEdges}
            className="no-scrollbar relative flex snap-x gap-2 overflow-x-auto scroll-smooth px-0.5 py-1"
          >
            {items.map((it, i) => {
              const on = i === index;
              return (
                <button
                  key={it.key}
                  ref={(el) => {
                    thumbRefs.current[i] = el;
                  }}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={label(it)}
                  aria-current={on ? "true" : undefined}
                  tabIndex={on ? 0 : -1}
                  className={`relative h-16 w-16 shrink-0 snap-start overflow-hidden rounded-lg border-2 bg-surface-muted transition sm:h-20 sm:w-20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${on ? "border-primary" : "border-border-subtle opacity-80 hover:opacity-100"}`}
                >
                  {it.type === "image" ? (
                    <Image
                      src={it.src}
                      alt=""
                      fill
                      sizes="80px"
                      unoptimized={isRemoteHttp(it.src)}
                    className="object-contain bg-white p-1"
                    />
                  ) : (
                    <>
                      {it.video.kind === "youtube" && (
                        <Image
                          src={it.video.thumbnail}
                          alt=""
                          fill
                          sizes="80px"
                          unoptimized
                          className="object-cover"
                        />
                      )}
                      <span
                        className={`absolute inset-0 flex items-center justify-center text-white ${it.video.kind === "youtube" ? "bg-black/35" : "bg-secondary"}`}
                      >
                        <PlayIcon className="h-6 w-6" />
                      </span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
          {edges.prev && (
            <>
              <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-linear-to-r from-white to-transparent" />
              <button
                type="button"
                aria-label="Show previous thumbnails"
                onClick={() => scrollStrip(-1)}
                className="absolute left-0 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-border-subtle bg-white/95 text-text-secondary shadow-xs transition hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
              >
                <Chevron dir="left" />
              </button>
            </>
          )}
          {edges.next && (
            <>
              <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-linear-to-l from-white to-transparent" />
              <button
                type="button"
                aria-label="Show more thumbnails"
                onClick={() => scrollStrip(1)}
                className="absolute right-0 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-border-subtle bg-white/95 text-text-secondary shadow-xs transition hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
              >
                <Chevron dir="right" />
              </button>
            </>
          )}
        </div>
      )}

      {zoomOpen && current.type === "image" && (
        <Lightbox
          items={imageItems}
          index={Math.max(0, imageIndex)}
          name={productName}
          onClose={() => setZoomOpen(false)}
          onIndex={(i) =>
            setActive(items.findIndex((x) => x.key === imageItems[i].key))
          }
        />
      )}
    </div>
  );
}
