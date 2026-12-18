"use client";

import RouteError from "@/components/shop/RouteError";

export default function ShopsError({ reset }: { error: Error; reset: () => void }) {
  return <RouteError reset={reset} backHref="/shops" backLabel="All shops" />;
}
