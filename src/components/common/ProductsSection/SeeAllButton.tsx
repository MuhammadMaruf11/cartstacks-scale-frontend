import Link from "next/link";
import React from "react";
import SeeAllText from "./SeeAllText";

interface SeeAllButtonProps {
  href: string;
  className?: string;
}

export default function SeeAllButton({
  href,
  className = "",
}: SeeAllButtonProps) {
  return (
    <div className="text-center">
      <Link
        href={href}
        className={`inline-block mt-8 px-6 py-3 border border-primary text-primary hover:bg-primary hover:text-white transition ${className}`}
      >
        <SeeAllText />
      </Link>
    </div>
  );
}
