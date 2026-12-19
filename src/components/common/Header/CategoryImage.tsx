"use client";

import Image from "next/image";
import { useState } from "react";

// One category image. The box reserves its aspect ratio before the file loads (no
// layout shift) and the component renders nothing if the file is missing or fails,
// so a broken image never shows as a placeholder icon.
export default function CategoryImage({
  src,
  sizes,
  className = "",
  priority = false,
}: {
  src: string;
  sizes: string;
  /** Sets the aspect ratio / radius of the box, e.g. "aspect-[4/3] rounded-lg". */
  className?: string;
  priority?: boolean;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (failedSrc === src) return null;
  return (
    <span className={`relative block overflow-hidden bg-surface-muted ${className}`}>
      <Image
        src={src}
        alt=""
        fill
        sizes={sizes}
        priority={priority}
        onError={() => setFailedSrc(src)}
        className="object-cover transition-transform duration-300 group-hover/cat:scale-[1.03] motion-reduce:transition-none"
      />
    </span>
  );
}
