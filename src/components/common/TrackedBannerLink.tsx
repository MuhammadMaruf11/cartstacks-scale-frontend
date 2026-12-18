"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { trackBannerClickEvent } from "@/lib/storefrontEvents";

// PHASE 04 - a normal <Link> that also reports a banner / campaign click to the visitor tracker. A client component so server-rendered
// sections (e.g. the Mega Campaign banner) can use it. Reports only the banner id and its placement; navigation is never delayed.
export default function TrackedBannerLink({
  bannerId,
  placement,
  onClick,
  ...rest
}: ComponentProps<typeof Link> & { bannerId?: string | null; placement: string }) {
  return (
    <Link
      {...rest}
      onClick={(e) => {
        trackBannerClickEvent(bannerId, placement);
        onClick?.(e);
      }}
    />
  );
}
