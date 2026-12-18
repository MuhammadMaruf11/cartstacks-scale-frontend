// PHASE 12B — pure helpers for the newsletter subscriber CSV screens (no React, no network) so they can be unit-tested.
export type CsvExportScope = "selected" | "filtered" | "all";
export type RowAction = "CREATE" | "UPDATE" | "SKIP";
export type RowStatus = "VALID" | "UNCHANGED" | "INVALID" | "DUPLICATE";
export type BatchStatus = "PREVIEWED" | "PROCESSING" | "COMPLETED" | "COMPLETED_WITH_ERRORS" | "DISCARDED";

export interface CsvRowView {
  line: number; email: string; phone?: string; action: RowAction; status: RowStatus; errors: string[]; warnings: string[];
  changes: string[]; safetySkipped: boolean; outcome: "CREATED" | "UPDATED" | "UNCHANGED" | "FAILED" | null; failure: string | null;
}

export interface PreviewSummary {
  totalRows: number; validRows: number; invalidRows: number; duplicateRows: number; newSubscribers: number; toUpdate: number;
  unchanged: number; invalidEmails: number; missingIdentifier?: number; phoneOnlyRows?: number; invalidStatusValues: number; consentWarnings: number; skippedForSafety: number; willBeOptedIn: number;
}
export interface ResultSummary {
  totalRows: number; created: number; updated: number; unchanged: number; failed: number; invalid: number; duplicates: number; skippedForSafety: number; optedIn: number;
}
export interface SubscriberCsvBatch {
  id: string; fileName: string; fileSize: number; status: BatchStatus; totalRows: number;
  summary: { preview?: PreviewSummary; result?: ResultSummary } | null; warnings: string[]; rows?: CsvRowView[]; alreadyProcessed?: boolean;
  createdAt: string; completedAt?: string | null;
}

/** Export needs newsletter.export_contacts AND newsletter.manage_contacts; import needs newsletter.import_contacts AND manage_contacts. */
export function deriveSubscriberCsvAccess(has: (key: string) => boolean) {
  const manage = has("newsletter.manage_contacts");
  const canImport = manage && has("newsletter.import_contacts");
  const canExport = manage && has("newsletter.export_contacts");
  return { canImport, canExport, canSeeGuide: has("newsletter.import_contacts") || has("newsletter.export_contacts") };
}

export interface ExportFilters { search?: string; consent?: string; statusChannel?: string; status?: string }
export const hasActiveFilters = (f: ExportFilters) => Boolean(f.search || f.consent || f.status);

export function buildExportRequest(input: { scope: CsvExportScope; selectedIds: string[]; filters: ExportFilters; source?: string; createdFrom?: string; createdTo?: string }) {
  if (input.scope === "selected") return { scope: "selected" as const, ids: [...new Set(input.selectedIds)] };
  if (input.scope === "all") return { scope: "all" as const };
  const f = input.filters;
  const filters: Record<string, string> = {};
  if (f.search) filters.search = f.search;
  if (f.consent) filters.consent = f.consent;
  if (f.status) { filters.status = f.status; filters.statusChannel = f.statusChannel ?? "EMAIL"; }
  if (input.source) filters.source = input.source;
  if (input.createdFrom) filters.createdFrom = input.createdFrom;
  if (input.createdTo) filters.createdTo = input.createdTo;
  return { scope: "filtered" as const, filters };
}

export function describeExport(scope: CsvExportScope, o: { selected: number; filteredTotal?: number; total?: number }): string {
  if (scope === "selected") return `${o.selected} selected contact${o.selected === 1 ? "" : "s"}`;
  if (scope === "filtered") return `${o.filteredTotal ?? 0} contact${o.filteredTotal === 1 ? "" : "s"} matching the current search and filters`;
  return o.total === undefined ? "every contact" : `all ${o.total} contact${o.total === 1 ? "" : "s"}`;
}

/** What identifies a row on screen: the email, or the phone number for a phone-only row. */
export const rowIdentifier = (r: Pick<CsvRowView, "email" | "phone">): string => r.email || r.phone || "—";

export const ACTION_LABEL: Record<RowAction, string> = { CREATE: "Create", UPDATE: "Update", SKIP: "Skip" };
export function rowStatusText(r: Pick<CsvRowView, "status" | "outcome" | "action">): string {
  if (r.outcome === "CREATED") return "Created";
  if (r.outcome === "UPDATED") return "Updated";
  if (r.outcome === "UNCHANGED") return "No change";
  if (r.outcome === "FAILED") return "Failed";
  if (r.status === "INVALID") return "Invalid — not imported";
  if (r.status === "DUPLICATE") return "Duplicate — not imported";
  if (r.status === "UNCHANGED") return "No change";
  return r.action === "CREATE" ? "Will be created" : "Will be updated";
}

export type RowFilter = "all" | "problems" | "warnings" | "create" | "update" | "skip";
export function filterRows(rows: CsvRowView[], f: RowFilter): CsvRowView[] {
  switch (f) {
    case "problems": return rows.filter((r) => r.status === "INVALID" || r.status === "DUPLICATE" || r.outcome === "FAILED");
    case "warnings": return rows.filter((r) => r.warnings.length > 0);
    case "create": return rows.filter((r) => r.action === "CREATE");
    case "update": return rows.filter((r) => r.action === "UPDATE");
    case "skip": return rows.filter((r) => r.action === "SKIP");
    default: return rows;
  }
}

export interface Tile { key: string; label: string; value: number; tone: "neutral" | "good" | "warn" | "bad" }
export function previewTiles(s: PreviewSummary): Tile[] {
  return [
    { key: "total", label: "Rows in file", value: s.totalRows, tone: "neutral" },
    { key: "valid", label: "Ready to import", value: s.validRows, tone: "good" },
    { key: "new", label: "New contacts (no consent)", value: s.newSubscribers, tone: "good" },
    { key: "update", label: "Existing to update", value: s.toUpdate, tone: "neutral" },
    { key: "unchanged", label: "No change (skip)", value: s.unchanged, tone: "neutral" },
    { key: "invalid", label: "Invalid rows", value: s.invalidRows, tone: s.invalidRows ? "bad" : "neutral" },
    { key: "dup", label: "Duplicate rows", value: s.duplicateRows, tone: s.duplicateRows ? "bad" : "neutral" },
    { key: "email", label: "Invalid emails", value: s.invalidEmails, tone: s.invalidEmails ? "bad" : "neutral" },
    { key: "noid", label: "No email or phone", value: s.missingIdentifier ?? 0, tone: s.missingIdentifier ? "bad" : "neutral" },
    { key: "phoneonly", label: "Phone-only rows", value: s.phoneOnlyRows ?? 0, tone: "neutral" },
    { key: "status", label: "Invalid status values", value: s.invalidStatusValues, tone: s.invalidStatusValues ? "bad" : "neutral" },
    { key: "consent", label: "Consent warnings", value: s.consentWarnings, tone: s.consentWarnings ? "warn" : "neutral" },
    { key: "safety", label: "Skipped for safety", value: s.skippedForSafety, tone: s.skippedForSafety ? "warn" : "neutral" },
  ];
}

export function resultTiles(r: ResultSummary): Tile[] {
  return [
    { key: "created", label: "Created", value: r.created, tone: "good" },
    { key: "updated", label: "Updated", value: r.updated, tone: "good" },
    { key: "unchanged", label: "No change", value: r.unchanged, tone: "neutral" },
    { key: "failed", label: "Failed to save", value: r.failed, tone: r.failed ? "bad" : "neutral" },
    { key: "invalid", label: "Invalid (not imported)", value: r.invalid, tone: r.invalid ? "bad" : "neutral" },
    { key: "dup", label: "Duplicates (not imported)", value: r.duplicates, tone: r.duplicates ? "bad" : "neutral" },
  ];
}

/** Never says "success" when anything was not imported. */
export function resultHeadline(status: BatchStatus, r: ResultSummary): { type: "success" | "warning" | "info"; text: string } {
  const done = r.created + r.updated;
  if (status === "COMPLETED") return { type: "success", text: `Import finished: ${r.created} created, ${r.updated} updated, ${r.unchanged} already up to date. No marketing consent was granted.` };
  if (status === "COMPLETED_WITH_ERRORS")
    return { type: "warning", text: `Import finished with problems: ${done} contact${done === 1 ? "" : "s"} saved, but ${r.failed + r.invalid + r.duplicates} row${r.failed + r.invalid + r.duplicates === 1 ? " was" : "s were"} NOT imported. Download the error report.` };
  return { type: "info", text: "This import is not finished." };
}

export const canConfirm = (b: Pick<SubscriberCsvBatch, "status" | "summary">) => b.status === "PREVIEWED" && (b.summary?.preview?.validRows ?? 0) > 0;
export const canRetry = (b: SubscriberCsvBatch) => b.status === "COMPLETED_WITH_ERRORS" && (b.rows ?? []).some((r) => r.outcome === "FAILED");
export const hasProblemRows = (b: SubscriberCsvBatch) => (b.rows ?? []).some((r) => r.status === "INVALID" || r.status === "DUPLICATE" || r.outcome === "FAILED");

/** The same wording is shown in the import dialog and tested, so the warning can never silently disappear. */
export const CONSENT_WARNING_TITLE = "Importing contact details does not give marketing consent";
export const CONSENT_WARNING_POINTS = [
  "New contacts are saved with NO marketing consent and will not receive campaigns.",
  "A consent or subscription-status column in your file is never applied. Blank cells never change anything either.",
  "Contacts who are opted in keep their consent record; contacts who unsubscribed stay unsubscribed.",
  "To record consent, use “Record consent” on the contact, with a note saying how it was given.",
  "Importing never sends any email, WhatsApp or SMS.",
];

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
