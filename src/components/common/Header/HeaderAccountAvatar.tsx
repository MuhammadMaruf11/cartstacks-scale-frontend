"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { MdAccountCircle } from "react-icons/md";

// MINI PHASE 00E3: the header's account icon. Shows the customer's profile image when there is one; a missing or broken
// image falls back to the existing MdAccountCircle icon (same size as before, so the header layout does not shift).
export default function HeaderAccountAvatar({
  image,
  alt = "",
  sizeClass,
  iconClass,
}: {
  image?: string | null;
  alt?: string;
  sizeClass: string; // e.g. "h-7 w-7"
  iconClass: string; // the icon's existing text-size/colour classes
}) {
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);
  if (image && image !== brokenSrc) {
    return (
      <img
        src={image}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setBrokenSrc(image)}
        className={`${sizeClass} shrink-0 rounded-full border border-border-subtle object-cover`}
      />
    );
  }
  return <MdAccountCircle aria-hidden="true" className={iconClass} />;
}
