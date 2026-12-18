// MINI PHASE 00G - pure helpers for the Super Admin "Move to Processing" override. No React, no network.
// The BACKEND is the authority: GET/POST /v1/orders/:id/override/processing are SUPER_ADMIN-only (403 for anyone else) and the
// server re-checks everything on every save. Nothing here grants a capability; it only decides what the UI shows.

export const OVERRIDE_TARGET = "PROCESSING" as const;

/** Shape of GET/POST /orders/:id/override/processing (state part). */
export interface ProcessingOverrideState {
  orderId?: string;
  status: string;
  canOverride: boolean;
  editUnlocked: boolean;
  unlockedAt: string | null;
  unlockedFromStatus: string | null;
}

/** Unwraps the `{ data }` envelope some endpoints use and keeps only a well-formed state (otherwise null = treat as locked). */
export function readOverrideState(raw: unknown): ProcessingOverrideState | null {
  const r: any = (raw as any)?.data && typeof (raw as any).data === "object" && "status" in (raw as any).data ? (raw as any).data : raw;
  if (!r || typeof r !== "object" || typeof r.status !== "string") return null;
  return {
    orderId: typeof r.orderId === "string" ? r.orderId : undefined,
    status: r.status,
    canOverride: r.canOverride === true,
    editUnlocked: r.editUnlocked === true,
    unlockedAt: typeof r.unlockedAt === "string" ? r.unlockedAt : null,
    unlockedFromStatus: typeof r.unlockedFromStatus === "string" ? r.unlockedFromStatus : null,
  };
}

/**
 * Whether the state query is worth sending at all. Only a session whose admin token says SUPER_ADMIN asks; this is a display
 * hint (it avoids a 403 for every Admin/Staff page view). A wrong/forged hint gets a 403 from the server and shows nothing.
 */
export function shouldQueryOverride(o: { tokenRole: string | null | undefined; orderDeleted: boolean; canView: boolean }): boolean {
  return o.tokenRole === "SUPER_ADMIN" && o.canView && !o.orderDeleted;
}

/** The "Move to Processing" button: Super Admin only, only while the server says the override can be applied. */
export function canShowOverrideAction(o: { tokenRole: string | null | undefined; state: ProcessingOverrideState | null; orderDeleted: boolean }): boolean {
  return o.tokenRole === "SUPER_ADMIN" && !o.orderDeleted && !!o.state && o.state.canOverride === true && o.state.status !== OVERRIDE_TARGET;
}

/** Item editing is unlocked ONLY when the backend reported editUnlocked === true for a PROCESSING order. Never inferred from status. */
export function overrideEditUnlocked(state: ProcessingOverrideState | null | undefined, orderStatus: string): boolean {
  return !!state && state.editUnlocked === true && state.status === OVERRIDE_TARGET && orderStatus === OVERRIDE_TARGET;
}

const pretty = (s: string) => s.toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

export function confirmCopy(status: string, hasInvoice: boolean): { title: string; description: string; okText: string } {
  const from = pretty(status);
  return {
    title: "Move this order to Processing?",
    description:
      `This Super Admin override moves the order from ${from} to Processing and opens an edit window for its items and amounts. ` +
      `It is recorded in the order history. Stock follows the normal rules (a Cancelled / Returned / Failed-delivery order is deducted again)` +
      (hasInvoice ? ". The issued invoice is NOT changed." : "."),
    okText: "Move to Processing",
  };
}

export function unlockedMessage(state: ProcessingOverrideState): { title: string; description: string } {
  const from = state.unlockedFromStatus ? pretty(state.unlockedFromStatus) : null;
  const when = state.unlockedAt ? new Date(state.unlockedAt).toLocaleString() : null;
  return {
    title: "Super Admin override: editing unlocked",
    description:
      "This order was moved to Processing by a Super Admin override, so its items and amounts can be edited. " +
      "Any later status change closes this edit window." +
      (from ? ` Previous status: ${from}.` : "") +
      (when ? ` Override time: ${when}.` : ""),
  };
}

/** Warning shown when an invoice exists while the window is open: the invoice is never rewritten. */
export function invoiceUnchangedWarning(hasInvoice: boolean, editUnlocked: boolean): string | null {
  if (!hasInvoice || !editUnlocked) return null;
  return "An invoice was already issued for this order. Edits made in the override window do NOT change it: the issued invoice keeps the snapshot it was issued with.";
}

/** The history label for an order event / audit row written by the override (null for every other event). */
export function overrideHistoryLabel(ev: { type?: string | null; toStatus?: string | null; metadata?: any } | null | undefined): string | null {
  const md = ev?.metadata;
  if (ev?.type === "STATUS_CHANGED" && ev.toStatus === OVERRIDE_TARGET && md && typeof md === "object" && md.superAdminOverride === true) {
    return "Super Admin override";
  }
  if (md && typeof md === "object" && md.superAdminOverrideEdit === true) return "Super Admin override edit";
  return null;
}

/** Extra history line for an override edit that left the issued invoice alone. */
export function invoiceKeptLine(ev: { metadata?: any } | null | undefined): string | null {
  return ev?.metadata?.invoiceKeptUnchanged === true ? "Issued invoice kept unchanged" : null;
}
