"use client";

import { InfoCircleOutlined } from "@ant-design/icons";
import { IMAGE_FORMAT_HINT } from "@/lib/imageUpload";
import {
  formatSpecSize,
  resolveImageSpec,
  type ImageSpec,
  type ImageSpecKey,
} from "@/lib/imageSpecs";

// Shown beside EVERY image upload field: the recommended size + aspect ratio
// for that field's real purpose, plus accepted formats / max size.
export default function ImageSpecHint({
  spec,
  compact = false,
  className = "",
}: {
  spec?: ImageSpecKey | ImageSpec;
  compact?: boolean;
  className?: string;
}) {
  const s = resolveImageSpec(spec);
  const size = formatSpecSize(s);
  const ratio = s.ratio === "Flexible" ? "Flexible ratio" : `Ratio ${s.ratio}`;
  return (
    <div
      data-testid="image-spec-hint"
      className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted ${className}`}
    >
      <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2 py-0.5 font-medium text-text-secondary">
        <InfoCircleOutlined aria-hidden="true" />
        <span>
          Recommended: {size ? `${size} · ` : ""}
          {ratio}
        </span>
      </span>
      <span>{IMAGE_FORMAT_HINT}</span>
      {!compact && s.note ? <span className="basis-full">{s.note}</span> : null}
    </div>
  );
}
