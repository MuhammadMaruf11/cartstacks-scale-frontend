// PHASE 12A — pure helpers for the product CSV export UI (no React, no network) so they can be unit-tested.
export type ExportScope = "selected" | "filtered" | "all";

/** The list filters the export may reuse. Paging and sorting are deliberately NOT part of an export. */
export const EXPORT_FILTER_KEYS = [
  "search", "categoryId", "isActive", "stockStatus", "hasCampaign", "hasFlashSale", "minPrice", "maxPrice",
  "minSalePrice", "maxSalePrice", "hasMultipleVariations", "createdFrom", "createdTo", "updatedFrom", "updatedTo",
] as const;

export interface ExportRequestBody {
  scope: ExportScope;
  ids?: string[];
  filters?: Record<string, string>;
  includeVariations: boolean;
}

export function buildExportRequest(input: {
  scope: ExportScope;
  selectedIds: string[];
  search?: string;
  filters?: Record<string, unknown>;
  includeVariations: boolean;
}): ExportRequestBody {
  const body: ExportRequestBody = { scope: input.scope, includeVariations: input.includeVariations };
  if (input.scope === "selected") body.ids = [...new Set(input.selectedIds)];
  if (input.scope === "filtered") {
    const merged: Record<string, unknown> = { ...(input.filters ?? {}), search: input.search };
    const out: Record<string, string> = {};
    for (const k of EXPORT_FILTER_KEYS) {
      const v = merged[k];
      if (typeof v === "string" && v.trim() !== "") out[k] = v.trim();
      else if (typeof v === "number" || typeof v === "boolean") out[k] = String(v);
    }
    body.filters = out;
  }
  return body;
}

export const hasActiveFilters = (search: string | undefined, filters: Record<string, unknown> | undefined) =>
  Object.keys(buildExportRequest({ scope: "filtered", selectedIds: [], search, filters, includeVariations: true }).filters ?? {}).length > 0;

/** Plain-language description of what an export will contain (shown in the dialog). */
export function describeExport(scope: ExportScope, o: { selected: number; filteredTotal?: number; total?: number }): string {
  const plural = (n: number) => `${n} product${n === 1 ? "" : "s"}`;
  if (scope === "selected") return o.selected === 0 ? "Select products in the list first." : `The ${plural(o.selected)} you ticked.`;
  if (scope === "filtered") return `${plural(o.filteredTotal ?? 0)} matching the current search and filters.`;
  return `Every product in the catalogue${o.total !== undefined ? ` (${plural(o.total)})` : ""}.`;
}

/** An export error arrives as a Blob (responseType: blob); read the server's message out of it. */
export async function readBlobError(data: unknown, fallback: string): Promise<string> {
  try {
    const text = data instanceof Blob ? await data.text() : typeof data === "string" ? data : "";
    const json = JSON.parse(text);
    const m = json?.message ?? json?.error?.message ?? json?.data?.message;
    return Array.isArray(m) ? m.join(" ") : typeof m === "string" && m ? m : fallback;
  } catch {
    return fallback;
  }
}
