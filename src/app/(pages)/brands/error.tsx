"use client";

import RouteError from "@/components/shop/RouteError";

export default function BrandsError({ reset }: { error: Error; reset: () => void }) {
  return <RouteError reset={reset} backHref="/brands" backLabel="All brands" />;
}
