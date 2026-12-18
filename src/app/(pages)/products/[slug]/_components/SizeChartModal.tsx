"use client";
import { useEffect, useRef } from "react";
import Image from "next/image";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";

export default function SizeChartModal({
  isOpen,
  onClose,
  sizeChartImage,
}: {
  isOpen: boolean;
  onClose: () => void;
  sizeChartImage?: string;
}) {
  useBodyScrollLock(isOpen);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="size-chart-title"
      className="fixed inset-0 z-100 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div className="relative w-full max-w-lg rounded-xl border border-border-subtle bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close size chart"
          className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full text-2xl text-text-secondary hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span aria-hidden="true">&times;</span>
        </button>
        <h2 id="size-chart-title" className="mb-4 text-lg font-bold text-primary">Size Chart</h2>
        {sizeChartImage ? (
          <div className="relative h-87.5 w-full sm:h-112.5">
            <Image src={sizeChartImage} alt="Size chart" fill sizes="(min-width: 640px) 512px, 100vw" className="rounded-md object-contain" />
          </div>
        ) : (
          <p className="py-6 text-center text-text-muted">No size chart available.</p>
        )}
      </div>
    </div>
  );
}
