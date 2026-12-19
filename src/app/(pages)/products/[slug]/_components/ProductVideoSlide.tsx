"use client";
import { useState } from "react";
import Image from "next/image";
import type { ProductVideo } from "@/lib/productVideo";

// The product video as the gallery's main item. Nothing autoplays: YouTube
// shows its poster + play button and the iframe is only created after the
// customer presses play (no third-party requests until then); the gallery
// renders only the ACTIVE item, so switching away unmounts it and stops
// playback. Direct files use the native <video controls> (metadata only).
export default function ProductVideoSlide({
  video,
  title,
}: {
  video: Exclude<ProductVideo, { kind: "link" }>;
  title: string;
}) {
  const [playing, setPlaying] = useState(false);
  // the YouTube poster can fail (video removed / offline): fall back to a plain dark poster, keep the play button
  const [posterBroken, setPosterBroken] = useState(false);

  if (video.kind === "file") {
    return (
      <video
        src={video.url}
        controls
        playsInline
        preload="metadata"
        className="absolute inset-0 h-full w-full bg-black object-contain"
        aria-label={`${title} video`}
      />
    );
  }

  if (playing) {
    return (
      <iframe
        src={video.embedUrl}
        title={`${title} video`}
        allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        className="absolute inset-0 h-full w-full border-0"
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      className="group absolute inset-0 block h-full w-full bg-black focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
      aria-label={`Play ${title} video`}
    >
      {!posterBroken && (
        <Image
          src={video.thumbnail}
          alt=""
          fill
          sizes="(min-width: 1024px) 50vw, 100vw"
          // already a small CDN JPEG: skip the optimiser so the poster never depends on IMAGE_REMOTE_HOSTS
          unoptimized
          className="object-cover opacity-90"
          onError={() => setPosterBroken(true)}
        />
      )}
      <span className="absolute inset-0 flex items-center justify-center">
        <span className="hp-press flex h-16 w-16 items-center justify-center rounded-full bg-primary text-white shadow-lg transition group-hover:brightness-90">
          <svg viewBox="0 0 24 24" className="ml-1 h-8 w-8" fill="currentColor" aria-hidden="true">
            <path d="M8 5v14l11-7z" />
          </svg>
        </span>
      </span>
    </button>
  );
}
