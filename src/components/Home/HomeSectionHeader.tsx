import Link from "next/link";
import type { ReactNode } from "react";
import HomeIcon from "./HomeIcon";

export interface HeaderBadge {
  text: string;
  /** Full Tailwind classes for background + text colour. */
  className: string;
}

interface HomeSectionHeaderProps {
  icon?: string;
  /** Classes for the rounded icon tile (bg + text colour). Omit for a bare icon. */
  tileClassName?: string;
  /** Colour class for a bare (tile-less) icon. */
  bareIconClassName?: string;
  title: string;
  badges?: HeaderBadge[];
  subtitle?: string;
  /** Rendered right after the title/badges (e.g. a countdown). */
  extra?: ReactNode;
  href?: string;
  linkLabel?: string;
  linkClassName?: string;
  showLinkChevron?: boolean;
}

// Section heading used by every Homepage block: icon tile, title, optional
// badges + subtitle on the left, and a "view all" link on the right.
export default function HomeSectionHeader({
  icon,
  tileClassName,
  bareIconClassName = "text-primary",
  title,
  badges,
  subtitle,
  extra,
  href,
  linkLabel,
  linkClassName = "text-secondary",
  showLinkChevron = true,
}: HomeSectionHeaderProps) {
  return (
    <div className="home-section-heading flex items-center justify-between gap-3 px-4">
      <div className="flex min-w-0 items-center gap-2">
        {icon &&
          (tileClassName ? (
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tileClassName}`}
            >
              <HomeIcon name={icon} className="text-[20px]" />
            </div>
          ) : (
            <HomeIcon
              name={icon}
              className={`shrink-0 text-[22px] ${bareIconClassName}`}
            />
          ))}
        <div className="flex min-w-0 flex-col">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="text-[16px] font-bold text-primary">{title}</h3>
            {badges?.map((b) => (
              <span
                key={b.text}
                className={`rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase ${b.className}`}
              >
                {b.text}
              </span>
            ))}
            {extra}
          </div>
          {subtitle && (
            <span className="text-[11px] text-text-secondary">{subtitle}</span>
          )}
        </div>
      </div>
      {href && linkLabel && (
        <Link
          href={href}
          className={`flex shrink-0 items-center gap-0.5 text-[12px] font-semibold hover:underline ${linkClassName}`}
        >
          {linkLabel}
          {showLinkChevron && (
            <HomeIcon name="chevron_right" className="text-[16px]" />
          )}
        </Link>
      )}
    </div>
  );
}
