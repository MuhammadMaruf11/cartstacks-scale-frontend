/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert, Spin, Tag } from "antd";
import { checkVideoInput } from "@/lib/productVideo";
import { fetchYoutubePreview, type YoutubeAvailability } from "@/services/mediaService";
import { useDebounce } from "@/hooks/useDebounce";

const STATUS: Record<YoutubeAvailability, { color: string; label: string; help: string }> = {
  available: { color: "green", label: "Video found", help: "This video can be played on the product page." },
  unavailable: {
    color: "red",
    label: "Video unavailable",
    help: "YouTube reports this video as removed, private or not found. It will not play on the product page.",
  },
  embedding_disabled: {
    color: "orange",
    label: "Embedding disabled",
    help: "The video owner has turned off embedding, so it may not play on the product page.",
  },
  unknown: {
    color: "default",
    label: "Not verified",
    help: "Couldn't check this video with YouTube right now. The link format is valid.",
  },
};

// Live check under the product "Video URL" field: format validation happens instantly in the browser; YouTube
// availability + title come from OUR API (GET /media/youtube/preview) after a short pause. A failed or forbidden
// preview request never blocks the form — the thumbnail (built from the validated id) is still shown.
export default function VideoUrlPreview({ value }: { value?: string }) {
  const check = checkVideoInput(value);
  const debounced = useDebounce(check.state === "youtube" ? check.video.watchUrl : "", 500);
  const [thumbBroken, setThumbBroken] = useState<string | null>(null);

  const ytId = check.state === "youtube" ? check.video.id : null;
  const ready = !!ytId && debounced === (check.state === "youtube" ? check.video.watchUrl : "");
  const preview = useQuery({
    queryKey: ["youtube-preview", ytId],
    queryFn: ({ signal }) => fetchYoutubePreview(debounced, signal),
    enabled: ready,
    staleTime: 10 * 60_000,
    retry: false,
  });

  if (check.state === "empty") return null;

  if (check.state === "invalid") {
    return <Alert className="mt-2" type="error" showIcon title={check.message} role="alert" />;
  }

  if (check.state === "file") {
    return (
      <Alert className="mt-2" type="info" showIcon title="Direct video file — it plays with the browser's built-in player." />
    );
  }

  if (check.state === "link") {
    return (
      <Alert
        className="mt-2"
        type="info"
        showIcon
        title="Other video site — the product page will show a “Watch product video” link (no embedded player)."
      />
    );
  }

  const status = preview.data?.status;
  const info = status ? STATUS[status] : null;
  const checking = ready && preview.isLoading;

  return (
    <div className="mt-2 flex w-full max-w-xl flex-col gap-3 rounded-lg border border-border-subtle bg-surface-bg p-3 sm:flex-row">
      <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded bg-black sm:w-48">
        {thumbBroken === ytId ? (
          <div className="flex h-full items-center justify-center text-xs text-white/70">No thumbnail</div>
        ) : (
          <img
            src={check.video.thumbnail}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover"
            onError={() => setThumbBroken(ytId)}
          />
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-1.5 text-sm" aria-live="polite">
        {checking ? (
          <span className="inline-flex items-center gap-2 text-text-muted">
            <Spin size="small" /> Checking video…
          </span>
        ) : info ? (
          <>
            <Tag color={info.color} className="m-0">
              {info.label}
            </Tag>
            {preview.data?.title ? (
              <p className="truncate font-medium text-text-secondary" title={preview.data.title}>
                {preview.data.title}
              </p>
            ) : null}
            {preview.data?.author ? <p className="truncate text-xs text-text-muted">{preview.data.author}</p> : null}
            <p className="text-xs text-text-muted">{info.help}</p>
          </>
        ) : (
          <>
            <Tag className="m-0">YouTube link</Tag>
            <p className="text-xs text-text-muted">
              Valid YouTube link. Availability couldn&apos;t be checked right now.
            </p>
          </>
        )}
        <a
          href={check.video.watchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block text-xs font-medium text-primary underline"
        >
          Open on YouTube ↗
        </a>
      </div>
    </div>
  );
}
