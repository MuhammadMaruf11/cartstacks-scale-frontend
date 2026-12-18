// PHASE 09A — pure helpers for the order CSV archive screen (no React, no network). The server validates everything again;
// these checks only give early, readable feedback and describe the selection the admin is about to confirm.

import type { IntegrityInfo } from "./dbBackup";
export const MAX_SELECTED_ORDERS = 1000;
export const ARCHIVE_CODE_RE = /^CSVA-\d{8}-[0-9A-F]{6}$/;

export type ArchiveMode = "FILTER" | "SELECTED";
export interface ArchiveSelection { mode: ArchiveMode; orderIds?: string[]; createdFrom?: string; createdTo?: string; status?: string }
export interface ArchiveForm { mode: ArchiveMode; createdFrom: string; createdTo: string; status: string; selectedIds: string[] }
export const emptyArchiveForm = (): ArchiveForm => ({ mode: "FILTER", createdFrom: "", createdTo: "", status: "", selectedIds: [] });

export interface ArchiveIssue { code: string; message: string; count?: number; sample?: string[] }
export interface ArchivePreview {
  selection: ArchiveSelection;
  orders: number;
  expectedRecords: Record<string, number>;
  excluded: { offloaded: number; softDeleted: number };
  exclusions: ArchiveIssue[];
  blockers: ArchiveIssue[];
  canCreate: boolean;
}
export interface ArchiveOverview {
  formatVersion: number;
  limits: { maxOrdersPerArchive: number; maxSelectedOrders: number };
  storage: { writable: boolean; freeBytes: number | null };
  files: { name: string; entity: string; partial: boolean }[];
  statuses: string[];
  dateBasis: string;
}
export interface ArchiveSummary {
  code: string; bytes: number; readable: boolean; createdAt: string; formatVersion: number | null;
  selection: { mode?: ArchiveMode; createdFrom?: string | null; createdTo?: string | null; status?: string | null; selectedOrders?: number } | null;
  exportedOrderDateRange: { from: string | null; to: string | null } | null;
  totals: Record<string, number> | null; warnings: number; exclusions: number; verified: boolean; /** 09CA integrity contract (checksum + verification state); absent on older API responses */ integrity?: IntegrityInfo; createdBy: { userId: string } | null;
}
export interface PickerOrder { id: string; orderNumber: string; status: string; paymentStatus: string; total: string; createdAt: string; offloaded: boolean }

export function isRealDay(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const y = Number(m[1]); const mo = Number(m[2]); const d = Number(m[3]);
  const t = new Date(Date.UTC(y, mo - 1, d));
  return y >= 2000 && y <= 2100 && t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}

/** Readable problems with the form, or an empty list. */
export function validateArchiveForm(f: ArchiveForm): string[] {
  const out: string[] = [];
  if (f.mode === "SELECTED") {
    if (f.selectedIds.length === 0) out.push("Select at least one order.");
    if (f.selectedIds.length > MAX_SELECTED_ORDERS) out.push(`Select at most ${MAX_SELECTED_ORDERS} orders; use a date range for larger archives.`);
    return out;
  }
  if (!f.createdFrom && !f.createdTo) out.push("Choose a start date, an end date, or both.");
  if (f.createdFrom && !isRealDay(f.createdFrom)) out.push("The start date is not a valid date.");
  if (f.createdTo && !isRealDay(f.createdTo)) out.push("The end date is not a valid date.");
  if (f.createdFrom && f.createdTo && isRealDay(f.createdFrom) && isRealDay(f.createdTo) && f.createdFrom > f.createdTo) out.push("The start date is after the end date.");
  return out;
}

/** The exact selection sent to the server (only the fields of the chosen mode). */
export function buildSelection(f: ArchiveForm): ArchiveSelection {
  if (f.mode === "SELECTED") return { mode: "SELECTED", orderIds: [...new Set(f.selectedIds)] };
  return { mode: "FILTER", ...(f.createdFrom ? { createdFrom: f.createdFrom } : {}), ...(f.createdTo ? { createdTo: f.createdTo } : {}), ...(f.status ? { status: f.status } : {}) };
}

/** Lines shown in the confirmation dialog so the admin sees exactly what will be archived. */
export function describeSelection(s: ArchiveSelection): string[] {
  if (s.mode === "SELECTED") return [`${s.orderIds?.length ?? 0} selected order(s)`];
  const lines: string[] = [];
  if (s.createdFrom && s.createdTo) lines.push(`Orders created from ${s.createdFrom} to ${s.createdTo} (UTC days, both included)`);
  else if (s.createdFrom) lines.push(`Orders created on or after ${s.createdFrom} (UTC)`);
  else if (s.createdTo) lines.push(`Orders created on or before ${s.createdTo} (UTC)`);
  lines.push(s.status ? `Status: ${s.status}` : "Any status");
  return lines;
}

export function formatBytes(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "-";
  if (n < 1024) return `${n} B`;
  const u = ["KB", "MB", "GB"];
  let v = n / 1024; let i = 0;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return `${v.toFixed(v < 10 ? 1 : 0)} ${u[i]}`;
}

/** The confirm button is enabled only for a preview the server says can be created. */
export const previewConfirmable = (p: ArchivePreview | null | undefined): boolean => !!p && p.canCreate && p.blockers.length === 0 && p.orders > 0;

export const isValidArchiveCode = (c: string): boolean => ARCHIVE_CODE_RE.test(c);

export function selectionLabel(s: ArchiveSummary["selection"]): string {
  if (!s) return "-";
  if (s.mode === "SELECTED") return `${s.selectedOrders ?? 0} selected order(s)`;
  const range = s.createdFrom && s.createdTo ? `${s.createdFrom} → ${s.createdTo}` : s.createdFrom ? `from ${s.createdFrom}` : s.createdTo ? `until ${s.createdTo}` : "all dates";
  return s.status ? `${range} · ${s.status}` : range;
}
