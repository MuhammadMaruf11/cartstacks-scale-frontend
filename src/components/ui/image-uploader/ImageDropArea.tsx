"use client";

import { useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { InboxOutlined } from "@ant-design/icons";
import { IMAGE_ACCEPT } from "@/lib/imageUpload";

// Click / keyboard / drag-and-drop file picker shared by every image uploader.
// It only hands raw files to `onFiles` — validation and storage are the
// caller's job (see lib/imageUpload.ts).
export default function ImageDropArea({
  onFiles,
  multiple = false,
  disabled = false,
  title,
  hint,
  compact = false,
  inputRef,
}: {
  onFiles: (files: File[]) => void;
  multiple?: boolean;
  disabled?: boolean;
  title: string;
  hint?: string;
  compact?: boolean;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}) {
  const own = useRef<HTMLInputElement>(null);
  const input = inputRef ?? own;
  const [over, setOver] = useState(false);

  const open = () => {
    if (!disabled) input.current?.click();
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    if (disabled) return;
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length) onFiles(multiple ? files : files.slice(0, 1));
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      open();
    }
  };

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled}
      aria-label={title}
      onClick={open}
      onKeyDown={onKey}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
      className={`flex w-full flex-col items-center justify-center rounded-lg border-2 border-dashed text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
        compact ? "gap-0.5 px-3 py-3" : "gap-1 px-4 py-6"
      } ${
        disabled
          ? "cursor-not-allowed border-border-subtle bg-surface-muted opacity-60"
          : over
            ? "cursor-pointer border-primary bg-primary/5"
            : "cursor-pointer border-border-subtle bg-surface-bg hover:border-primary"
      }`}
    >
      <InboxOutlined className={`text-text-muted ${compact ? "text-xl" : "text-3xl"}`} aria-hidden="true" />
      <span className="text-sm font-medium text-text-secondary">{title}</span>
      {hint ? <span className="text-xs text-text-muted">{hint}</span> : null}
      <input
        ref={input}
        type="file"
        hidden
        accept={IMAGE_ACCEPT}
        multiple={multiple}
        disabled={disabled}
        data-testid="image-file-input"
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = ""; // allow re-picking the same file
          if (files.length) onFiles(files);
        }}
      />
    </div>
  );
}
