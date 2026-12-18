"use client";

import { VariantAxis } from "@/lib/variantSelection";

interface Props {
  axes: VariantAxis[];
  selection: Record<string, string>;
  onSelect: (attributeId: string, key: string) => void;
  isAvailable: (attributeId: string, key: string) => boolean;
  /** compact = smaller buttons (cart / modal) */
  compact?: boolean;
  /** "storefront" = homepage palette (Product Details page). Default keeps the
   *  original look so Quick View / cart variant modal are unchanged. */
  tone?: "default" | "storefront";
}

const getColorStyle = (label?: string | null, colorHex?: string | null) => {
  const name = label?.toLowerCase().trim();

  if (name === "multicolor") {
    return {
      background:
        "linear-gradient(135deg, red, orange, yellow, green, blue, indigo, violet)",
    };
  }

  if (name === "random") {
    return {
      background:
        "repeating-linear-gradient(45deg, #ccc, #ccc 2px, #fff 2px, #fff 6px)",
    };
  }

  return { backgroundColor: colorHex || "#000000" };
};

export default function VariantPicker({
  axes,
  selection,
  onSelect,
  isAvailable,
  compact,
  tone = "default",
}: Props) {
  const sf = tone === "storefront";
  return (
    <div className="space-y-4">
      {axes.map((axis) => (
        <div key={axis.attributeId}>
          <p className={sf ? "mb-2 text-sm font-semibold text-primary" : "mb-2 text-sm font-medium text-gray-700"}>{axis.name}</p>
          <div className="flex flex-wrap gap-2">
            {axis.values.map((v) => {
              const active = selection[axis.attributeId] === v.key;
              const available = isAvailable(axis.attributeId, v.key);

              const isColorType =
                (v.colorHex !== undefined && v.colorHex !== null) ||
                [
                  "black",
                  "white",
                  "red",
                  "blue",
                  "green",
                  "multicolor",
                  "random",
                ].includes(v.label?.toLowerCase() || "");

              return (
                <button
                  key={v.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelect(axis.attributeId, v.key)}
                  className={`flex items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-all ${
                    compact ? "min-h-10" : "min-h-11"
                  } ${
                    sf
                      ? `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                          active
                            ? "border-primary bg-primary/10 font-bold text-primary"
                            : available
                              ? "border-border-subtle bg-white text-primary hover:border-primary"
                              : "border-border-subtle bg-surface-muted text-text-muted line-through"
                        }`
                      : active
                        ? "border-black bg-black text-white"
                        : available
                          ? "border-gray-300 text-gray-700 hover:border-black"
                          : "border-gray-200 bg-gray-50 text-gray-300 line-through"
                  }`}
                >
                  {v.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={v.imageUrl}
                      alt=""
                      className="h-5 w-5 rounded object-cover"
                    />
                  ) : isColorType ? (
                    <span
                      className="inline-block h-4 w-4 rounded-full border border-gray-300"
                      style={getColorStyle(v.label, v.colorHex)}
                    />
                  ) : null}
                  {v.label}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
