// PHASE 06B — pure helpers for the campaign delete flow (no React / antd, so they can be tested directly).

export type CampaignDeleteRow = { id?: string; name?: string | null; status?: string | null };

/** The delete button is offered only with the existing campaigns.delete permission. */
export function canDeleteCampaigns(hasPermission: (key: string) => boolean): boolean {
  return hasPermission("campaigns.delete");
}

/** A live campaign is blocked up front (the server enforces the same rule); everything else is left to the server's checks. */
export function deleteBlockedReason(row: CampaignDeleteRow): string | null {
  if (row.status === "Active") {
    return `"${campaignLabel(row)}" is live right now. Deactivate it (or wait until it ends) before deleting.`;
  }
  return null;
}

export function campaignLabel(row: CampaignDeleteRow): string {
  const n = (row.name ?? "").trim();
  return n || "this campaign";
}

export function deleteConfirmTitle(row: CampaignDeleteRow): string {
  return `Delete campaign "${campaignLabel(row)}"?`;
}

export const DELETE_CONFIRM_BODY =
  "This permanently removes the campaign and its product price/limit settings. The products themselves, orders and customers are not affected. This cannot be undone.";

export function deleteSuccessMessage(name: string | undefined, unlinkedProducts?: number): string {
  const label = name?.trim() ? `Campaign "${name.trim()}"` : "Campaign";
  const n = unlinkedProducts ?? 0;
  return n > 0 ? `${label} deleted. ${n} product link${n === 1 ? "" : "s"} removed; the products are unchanged.` : `${label} deleted.`;
}

export const DELETE_FALLBACK_ERROR = "The campaign could not be deleted. Please try again.";

/** Server message when it sent one (409 live / has orders, 403 permission, 404), otherwise a plain fallback. */
export function deleteErrorMessage(err: unknown): string {
  const msg = (err as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
  if (typeof msg === "string" && msg.trim()) return msg.startsWith("PERMISSION_DENIED") ? "You do not have permission to delete campaigns." : msg;
  if (Array.isArray(msg) && typeof msg[0] === "string") return msg[0];
  return DELETE_FALLBACK_ERROR;
}
