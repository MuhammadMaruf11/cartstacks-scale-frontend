import { safeJsonLd } from "@/lib/structuredData";

/**
 * Renders one JSON-LD block (server component, no client JS). Renders nothing
 * for null/undefined so callers can pass a builder result directly. The payload
 * is escaped by safeJsonLd so it can't terminate the <script> element.
 */
export default function JsonLd({ data }: { data: Record<string, unknown> | null | undefined }) {
  if (!data) return null;
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(data) }} />;
}
