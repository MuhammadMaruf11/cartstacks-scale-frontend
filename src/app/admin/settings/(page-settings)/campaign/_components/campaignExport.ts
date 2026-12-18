// PHASE 06A — pure helpers for the Campaign list filters and the Export CSV action (no React, no axios), so they can be
// unit-tested. This only decides what is SHOWN; the backend enforces the admin tier + campaigns.view on GET /campaigns/export.

/** The statuses the backend derives for a campaign (see CampaignService / campaign-export.core.ts). */
export const CAMPAIGN_STATUS_OPTIONS = [
  { value: "Active", label: "Active" },
  { value: "Upcoming", label: "Upcoming" },
  { value: "Expired", label: "Expired" },
  { value: "Inactive", label: "Inactive" },
] as const;

export type CampaignStatusFilter = (typeof CAMPAIGN_STATUS_OPTIONS)[number]["value"];

export interface CampaignFilterState {
  search: string;
  status?: CampaignStatusFilter | null;
}

export interface CampaignFilterParams {
  search?: string;
  status?: CampaignStatusFilter;
}

/** Query params for BOTH the list and the export, so the file always matches what the filtered list shows. Blank = omitted. */
export function campaignFilterParams(f: CampaignFilterState): CampaignFilterParams {
  const out: CampaignFilterParams = {};
  const search = f.search.trim();
  if (search) out.search = search;
  if (f.status) out.status = f.status;
  return out;
}

/** Exporting needs campaigns.view (the backend also requires the admin tier). */
export const canExportCampaigns = (has: (key: string) => boolean): boolean => has("campaigns.view");

export const EXPORT_FALLBACK_ERROR = "The campaign export could not be created. Please try again.";
export const EXPORT_EMPTY_HINT = "No campaigns match the current search / filter, so there is nothing to export.";

export interface ExportButtonInput {
  canExport: boolean;
  /** the permission lookup is still loading */
  permissionsLoading: boolean;
  /** the campaign list is still loading */
  listLoading: boolean;
  /** rows the current filters match, as far as the list knows (undefined until loaded) */
  rowCount: number | undefined;
  exporting: boolean;
}

export interface ExportButtonState {
  visible: boolean;
  disabled: boolean;
  loading: boolean;
  /** shown as a tooltip when the button is disabled */
  hint?: string;
}

export function exportButtonState(i: ExportButtonInput): ExportButtonState {
  if (!i.canExport && !i.permissionsLoading) return { visible: false, disabled: true, loading: false };
  if (i.permissionsLoading) return { visible: true, disabled: true, loading: false };
  if (i.exporting) return { visible: true, disabled: true, loading: true };
  if (!i.listLoading && i.rowCount === 0) return { visible: true, disabled: true, loading: false, hint: EXPORT_EMPTY_HINT };
  return { visible: true, disabled: i.listLoading, loading: false };
}

/** "Exported 12 campaigns" — singular / plural. */
export const exportSuccessMessage = (rows: number): string => `Exported ${rows} ${rows === 1 ? "campaign" : "campaigns"}.`;
