// PHASE 12A — pure helpers that turn an import batch into the preview / result tiles. No React, no network.
import type { ProductImportBatch } from "@/services/bulkUploadService";

export type Tone = "neutral" | "good" | "info" | "bad";
export interface SummaryItem {
  key: string;
  label: string;
  value: number;
  tone: Tone;
  hint?: string;
}

const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** Tiles for the preview step (nothing has been written yet). */
export function previewItems(b: ProductImportBatch): SummaryItem[] {
  const s = b.summary;
  return [
    { key: "lines", label: "Total rows", value: n(b.totalLines), tone: "neutral" },
    { key: "valid", label: "Valid rows", value: n(b.totalLines) - invalidLineCount(b), tone: "good", hint: "CSV lines that passed every check" },
    { key: "invalid", label: "Invalid rows", value: invalidLineCount(b), tone: n(b.invalidRows) > 0 ? "bad" : "neutral", hint: "Will NOT be imported (see the error report)" },
    { key: "newProducts", label: "New products", value: n(s?.newProducts), tone: "good" },
    { key: "updatedProducts", label: "Products to update", value: n(s?.updatedProducts), tone: "info" },
    { key: "newVariations", label: "New variations", value: n(s?.newVariations), tone: "good" },
    { key: "updatedVariations", label: "Variations to update", value: n(s?.updatedVariations), tone: "info" },
    { key: "unchanged", label: "No change", value: n(s?.unchangedProducts), tone: "neutral", hint: "Already up to date" },
    { key: "sku", label: "SKU conflicts", value: n(s?.skuConflicts), tone: n(s?.skuConflicts) > 0 ? "bad" : "neutral", hint: "Duplicate or already-used SKUs" },
  ];
}

/** Tiles for the finished import. Failed rows are always shown separately — success is never implied. */
export function resultItems(b: ProductImportBatch): SummaryItem[] {
  const s = b.summary;
  return [
    { key: "created", label: "Products created", value: n(b.createdRows), tone: "good" },
    { key: "updated", label: "Products updated", value: n(b.updatedRows), tone: "info" },
    { key: "newVariations", label: "Variations created", value: n(s?.newVariations), tone: "good" },
    { key: "updatedVariations", label: "Variations updated", value: n(s?.updatedVariations), tone: "info" },
    { key: "unchanged", label: "No change", value: n(b.skippedRows), tone: "neutral" },
    { key: "failed", label: "Failed", value: n(b.failedRows), tone: n(b.failedRows) > 0 ? "bad" : "neutral", hint: "Failed while importing" },
    { key: "invalid", label: "Invalid (skipped)", value: n(b.invalidRows), tone: n(b.invalidRows) > 0 ? "bad" : "neutral" },
  ];
}

/**
 * CSV lines that belong to invalid products. The batch carries its rows (with their line numbers) in the preview
 * response, so the figure is exact; without rows it falls back to the number of invalid products.
 */
export function invalidLineCount(b: ProductImportBatch): number {
  if (!b.rows) return n(b.invalidRows);
  return b.rows.filter((r) => r.status === "INVALID").reduce((t, r) => t + (r.lines?.length ?? 0), 0);
}

export const hasProblems = (b: ProductImportBatch) => n(b.invalidRows) > 0 || n(b.failedRows) > 0;

/** One plain sentence for the outcome banner. Never says "success" when anything failed. */
export function outcomeText(b: ProductImportBatch): { tone: "success" | "warning" | "error"; text: string } {
  const done = n(b.createdRows) + n(b.updatedRows);
  if (b.status === "PREVIEWED") {
    return n(b.invalidRows) > 0
      ? { tone: "warning", text: `${n(b.invalidRows)} product${n(b.invalidRows) === 1 ? "" : "s"} in this file have errors and will be skipped. Fix them and upload the file again, or import only the valid ones.` }
      : { tone: "success", text: "Every row passed validation. Nothing has been imported yet — review and confirm." };
  }
  if (b.status === "COMPLETED_WITH_ERRORS" || n(b.failedRows) > 0) {
    return { tone: "error", text: `Not everything was imported: ${done} saved, ${n(b.failedRows)} failed${n(b.invalidRows) > 0 ? `, ${n(b.invalidRows)} invalid` : ""}. Download the error report to see why.` };
  }
  if (n(b.invalidRows) > 0) {
    return { tone: "warning", text: `${done} saved. ${n(b.invalidRows)} invalid row${n(b.invalidRows) === 1 ? " was" : "s were"} skipped.` };
  }
  return { tone: "success", text: `Import finished: ${n(b.createdRows)} created, ${n(b.updatedRows)} updated, ${n(b.skippedRows)} unchanged.` };
}
