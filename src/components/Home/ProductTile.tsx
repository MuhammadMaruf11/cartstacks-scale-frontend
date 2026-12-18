import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import HomeIcon from "./HomeIcon";
import type { BadgeTone, ShowcaseBadge } from "./homeData";
import "./home.css";

export const BADGE_TONE: Record<BadgeTone, string> = {
  discount: "bg-badge-discount",
  new: "badge-new",
  featured: "badge-featured",
  flash: "bg-badge-flash",
  amber: "bg-amber-500",
  purple: "bg-purple-600",
  blue: "bg-blue-600",
  emerald: "bg-emerald-600",
  teal: "bg-teal-600",
  tertiary: "bg-tertiary",
  secondary: "bg-secondary",
  dark: "bg-secondary",
};

export type TileVariant = "rail" | "flash" | "wide" | "grid";

const VARIANT: Record<
  TileVariant,
  { width: string; aspect: string; compact: boolean }
> = {
  rail: {
    width: "w-56 flex-shrink-0",
    aspect: "aspect-square",
    compact: false,
  },
  flash: {
    width: "w-52 flex-shrink-0",
    aspect: "aspect-square",
    compact: false,
  },
  wide: {
    width: "w-60 flex-shrink-0",
    aspect: "aspect-square",
    compact: false,
  },
  grid: { width: "w-full", aspect: "aspect-square", compact: true },
};

export interface ProductTileProps {
  name: string;
  href: string;
  image?: string | null;
  price: string;
  oldPrice?: string;
  badges?: ShowcaseBadge[];
  rating?: string;
  ratingNote?: string;
  /** 0-100, renders the "Claimed" progress bar. */
  claimed?: number;
  leftLabel?: string;
  /** Wishlist heart — positioned top-right by the tile. */
  heart?: ReactNode;
  /** The two action buttons (see TileButton). */
  actions: ReactNode;
  variant?: TileVariant;
  /** MINI PHASE 14B - optional listing click-through callback (image / title link). */
  onOpen?: () => void;
}

// Presentational product card shared by every Homepage rail and grid. It
// knows nothing about where its data comes from: LiveProductTile feeds it
// real products (wishlist, quick view, links).
export default function ProductTile({
  name,
  href,
  image,
  price,
  oldPrice,
  badges,
  rating,
  ratingNote,
  claimed,
  leftLabel,
  heart,
  actions,
  variant = "rail",
  onOpen,
}: ProductTileProps) {
  const v = VARIANT[variant];
  const src = image || "/images/placeholder.avif";

  return (
    <div
      className={`home-product-tile hp-lift flex flex-col justify-between rounded-xl border border-border-subtle bg-white p-3 shadow-xs ${v.width}`}
    >
      <div>
        <div
          className={`relative mb-2 w-full overflow-hidden rounded-lg bg-surface-muted ${v.aspect}`}
        >
          <Link
            href={href}
            onClick={onOpen}
            aria-label={name}
            tabIndex={-1}
            className="absolute inset-0 block"
          >
            <Image
              src={src}
              alt={name}
              fill
              sizes="240px"
              className="object-cover"
            />
          </Link>
          {badges?.map((b) => (
            <span
              key={b.text + b.pos}
              className={`pointer-events-none absolute z-1 rounded px-1.5 py-0.5 text-[9px] font-bold text-white ${
                b.pos === "tl" ? "left-1.5 bottom-1.5" : "top-1.5 left-1.5"
              } ${BADGE_TONE[b.tone]} ${b.pos === "bl" ? "font-extrabold" : ""}`}
            >
              {b.text}
            </span>
          ))}
          {heart && (
            <div className="absolute right-1.5 top-1.5 z-10">{heart}</div>
          )}
        </div>

        <h4 className="home-product-name line-clamp-1 text-[13px] font-bold text-primary">
          <Link href={href} onClick={onOpen} className="hover:text-secondary">
            {name}
          </Link>
        </h4>

        {rating && (
          <div className="mt-1 flex items-center gap-1 text-[11px] text-text-secondary">
            <HomeIcon name="star" className="text-[14px] text-amber-500" />
            <span className="font-bold text-primary">{rating}</span>
            {ratingNote && (
              <span className="text-text-muted">{ratingNote}</span>
            )}
          </div>
        )}

        <div className="home-product-price mt-1 flex items-baseline gap-1.5">
          <span
            className={`home-product-current-price ${
              v.compact ? "text-[14px]" : "text-[15px]"
            } font-extrabold text-primary`}
          >
            {price}
          </span>
          {oldPrice && (
            <span className="home-product-old-price text-[11px] text-text-muted line-through">
              {oldPrice}
            </span>
          )}
        </div>

        {typeof claimed === "number" && (
          <div className="mt-2 flex flex-col gap-1">
            <div className="flex justify-between text-[10px] font-medium text-text-secondary">
              <span>Claimed: {claimed}%</span>
              {leftLabel && (
                <span
                  className={`font-bold ${
                    /left/i.test(leftLabel)
                      ? "text-badge-discount"
                      : "text-tertiary"
                  }`}
                >
                  {leftLabel}
                </span>
              )}
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${claimed}%` }}
              />
            </div>
          </div>
        )}
      </div>

      <div className="home-product-actions mt-2.5 grid w-full grid-cols-2 gap-1.5">{actions}</div>
    </div>
  );
}

interface TileButtonProps {
  kind: "add" | "buy" | "cart";
  /** Mini Phase 06: spans both columns of the action grid (the purchase button sits on its own row). */
  wide?: boolean;
  label: ReactNode;
  compact?: boolean;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  ariaLabel?: string;
}

// The orange "Add" / dark "Buy Now" pair. Renders a Link when given an href,
// a button otherwise.
export function TileButton({
  kind,
  wide = false,
  label,
  compact = false,
  href,
  onClick,
  disabled,
  ariaLabel,
}: TileButtonProps) {
  const cls = `hp-press flex items-center justify-center gap-0.5 rounded-lg font-bold text-white shadow-xs transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40 ${
    compact ? "min-h-10 px-1 text-[10px] leading-tight" : "min-h-11 px-2 text-[11px] leading-tight"
  } ${wide ? "col-span-2" : ""} ${
    kind === "add" || kind === "cart"
      ? "bg-primary hover:bg-orange-700"
      : "bg-secondary hover:bg-secondary/90"
  }`;

  if (href) {
    return (
      <Link
        href={href}
        onClick={onClick}
        className={cls}
        aria-label={ariaLabel}
      >
        {label}
      </Link>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cls}
      aria-label={ariaLabel}
    >
      {label}
    </button>
  );
}
