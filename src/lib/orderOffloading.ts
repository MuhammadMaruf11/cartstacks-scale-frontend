// PHASE 11EH — pure helpers for the Order Offloading screens (labels, colours, button rules, result summaries).
export type PackageStatus = "BUILDING" | "FAILED" | "EXPORTED" | "PARTIALLY_OFFLOADED" | "OFFLOADED" | "PARTIALLY_RESTORED" | "RESTORED";
export type EntryStatus = "PACKAGED" | "OFFLOADED" | "RESTORED" | "SKIPPED";

export const PACKAGE_STATUS_VIEW: Record<PackageStatus, { label: string; color: string; hint: string }> = {
  BUILDING: { label: "Building", color: "blue", hint: "The package is being created." },
  FAILED: { label: "Failed", color: "red", hint: "The package could not be created or verified. No order data was changed." },
  EXPORTED: { label: "Exported only", color: "default", hint: "A verified package exists. Nothing was removed from the database." },
  PARTIALLY_OFFLOADED: { label: "Partly offloaded", color: "orange", hint: "Some orders were removed; the rest were left untouched (see the order list)." },
  OFFLOADED: { label: "Offloaded", color: "green", hint: "Order items were moved into this package and can be restored." },
  PARTIALLY_RESTORED: { label: "Partly restored", color: "gold", hint: "Some orders were restored; others are still offloaded." },
  RESTORED: { label: "Restored", color: "cyan", hint: "Every order of this package is back in the database." },
};
export const ENTRY_STATUS_VIEW: Record<EntryStatus, { label: string; color: string }> = {
  PACKAGED: { label: "Exported (kept)", color: "default" },
  OFFLOADED: { label: "Offloaded", color: "green" },
  RESTORED: { label: "Restored", color: "cyan" },
  SKIPPED: { label: "Skipped", color: "orange" },
};

export const hasDownload = (s: PackageStatus) => s !== "FAILED" && s !== "BUILDING";
/** "Offload remaining" is offered while at least one order of the package is still only exported. */
export const canOffloadRemaining = (s: PackageStatus) => s === "EXPORTED" || s === "PARTIALLY_OFFLOADED";
export const canRestorePackage = (s: PackageStatus) => s === "OFFLOADED" || s === "PARTIALLY_OFFLOADED" || s === "PARTIALLY_RESTORED";
export const canRestoreEntry = (s: EntryStatus) => s === "OFFLOADED";

export const formatBytes = (n?: number | null) => (n == null ? "—" : n >= 1073741824 ? `${(n / 1073741824).toFixed(1)} GB` : n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.ceil(n / 1024))} KB`);
export const shortHash = (h?: string | null) => (h ? `${h.slice(0, 12)}…` : "—");

export interface OutcomeRow { orderId: string; orderNumber: string | null; outcome: string; code?: string; message?: string; warnings?: string[] }

/** One plain-language headline for a create / offload / restore result. */
export function resultHeadline(kind: "create" | "restore", r: { status?: string; counts?: Record<string, number>; aborted?: unknown; source?: string; sourceUntouched?: boolean; error?: string; packageId?: string | null }): { type: "success" | "warning" | "error"; text: string } {
  const c = r.counts ?? {};
  if (kind === "restore") {
    if (r.aborted) return { type: "error", text: "The stored package failed verification, so nothing was restored. No order data was changed." };
    const text = `${c.restored ?? 0} restored, ${c.skipped ?? 0} skipped, ${c.failed ?? 0} failed (of ${c.requested ?? 0}).${r.source === "SECONDARY" ? " Data was read from the verified secondary copy because the primary copy failed verification." : ""}`;
    return { type: (c.failed ?? 0) + (c.skipped ?? 0) === 0 ? "success" : (c.restored ?? 0) > 0 ? "warning" : "error", text };
  }
  if (r.status === "FAILED") return { type: "error", text: `${r.error ?? "The package could not be created."} ${r.sourceUntouched ? "Your orders were not changed." : ""}`.trim() };
  if (!r.packageId) return { type: "warning", text: "No package was created: none of the selected orders could be processed." };
  const text = `${c.packaged ?? 0} packaged, ${c.offloaded ?? 0} offloaded, ${c.skipped ?? 0} skipped, ${c.failed ?? 0} failed (of ${c.requested ?? 0}).`;
  return { type: (c.skipped ?? 0) + (c.failed ?? 0) === 0 ? "success" : "warning", text };
}

/** Plain-language names for the machine codes the server returns. */
export const REASON_LABEL: Record<string, string> = {
  ACTIVE_STATUS: "Still active", PAYMENT_NOT_SETTLED: "Payment not settled", TOO_RECENT: "Too recent", SOFT_DELETED: "In Deleted orders",
  ALREADY_OFFLOADED: "Already offloaded", FAILED_DELIVERY_NOT_RECEIVED: "Parcel not received back", ACTIVE_IMPORT: "Import running", ACTIVE_BULK_JOB: "Bulk job running",
  CHANGED_SINCE_EXPORT: "Changed after export", ALREADY_RESTORED: "Already restored", ORDER_ALREADY_LIVE: "Already in database", PRODUCT_MISSING: "Product missing",
  NOT_FOUND: "Not found", NOT_IN_PACKAGE: "Not in package", VERIFY_FAILED: "Verification failed", RESTORE_FAILED: "Restore failed", REMOVAL_FAILED: "Removal failed",
  PACKAGE_FAILED: "Package failed", ORDER_NUMBER_TAKEN: "Order number in use", PLATFORM_MISSING: "Platform missing", NOT_OFFLOADED: "Not offloaded",
};
export const reasonLabel = (code?: string) => (code ? (REASON_LABEL[code] ?? code) : "");

/** Selection helper: only orders the server says are eligible may be ticked for "Export & offload". */
export function selectableForOffload(rows: { id: string; eligible: boolean }[], selected: string[]): { ok: string[]; blocked: string[] } {
  const el = new Map(rows.map((r) => [r.id, r.eligible]));
  return { ok: selected.filter((id) => el.get(id) === true), blocked: selected.filter((id) => el.get(id) !== true) };
}

// PHASE 07B — dual storage status (pure, shared by the panel and tests).
export interface StorageLocationStatus {
  configured?: boolean; writable: boolean; location?: string; error?: string;
  freeBytes?: number | null; totalBytes?: number | null; minFreeBytes?: number; spaceStatus?: "ok" | "low" | "unknown"; spaceError?: string;
}
export interface StorageStatus {
  primary: StorageLocationStatus;
  secondary: StorageLocationStatus & { configured: boolean };
  dualProtected: boolean;
  copiesPerPackage: number;
  warning: string | null;
}
export type StorageBanner = { level: "danger" | "warning" | "ok"; title: string; text: string };

/** The one banner shown above the offloading tabs. Missing status (old server / load error) is never shown as "protected". */
export function storageBanner(s: StorageStatus | null | undefined): StorageBanner {
  if (!s) return { level: "warning", title: "Storage status unavailable", text: "Could not read the archive storage status, so protection cannot be confirmed. Do not assume archived items have a second copy." };
  if (!s.secondary.configured) {
    return {
      level: "danger",
      title: "No secondary archive storage — archived order items have only ONE copy",
      text: "Offloaded order line items exist only in one archive file on this server's disk. If that disk is lost, they are lost permanently and cannot be restored. Set ORDER_OFFLOAD_SECONDARY_DIR to a folder on a different disk or volume and restart the server.",
    };
  }
  if (!s.dualProtected) {
    return { level: "warning", title: "A storage location is not writable", text: "New packages cannot be saved in both locations right now, so no order data will be removed until this is fixed. Existing archive copies are not affected." };
  }
  return { level: "ok", title: "Dual storage active", text: "Every new package is saved and verified in both locations before any order data is removed." };
}

/** PHASE 07C: one plain sentence per location whose free space is low or could not be checked. Empty = nothing to warn about. */
export function spaceWarnings(s: StorageStatus | null | undefined): string[] {
  if (!s) return [];
  const out: string[] = [];
  const rows: [string, StorageLocationStatus & { configured?: boolean }, boolean][] = [["Primary archive", s.primary, true], ["Secondary archive", s.secondary, s.secondary.configured]];
  for (const [name, loc, active] of rows) {
    if (!active) continue;
    if (loc.spaceStatus === "low") out.push(`${name}: only ${formatBytes(loc.freeBytes)} free (minimum ${formatBytes(loc.minFreeBytes)}). New packages will be refused until space is freed; existing archives are not affected.`);
    else if (loc.spaceStatus === "unknown" || (loc.spaceStatus == null && loc.freeBytes == null)) out.push(`${name}: free disk space could not be checked. Check the disk manually; packages are still verified after writing.`);
  }
  return out;
}
