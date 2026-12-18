// PHASE 12C-A-F2 - pure helpers for the "Invoice Business Identity" settings form (no React, no network).
// The limits mirror the backend (invoice-business.util.ts), which re-validates everything on save.

export const INVOICE_BUSINESS_SETTING_KEY = "invoice_business";

export const INVOICE_BUSINESS_LIMITS = { name: 120, legalName: 160, address: 600, addressLines: 8, website: 200, footerNote: 240 } as const;

const FIELDS = ["businessName", "legalName", "logoUrl", "address", "phone", "email", "website", "bin", "tin", "tradeLicenseNo", "footerNote"] as const;

/**
 * The value to save: text fields trimmed, empty ones left out (an empty field means "use the fallback"), `showLogo` always a
 * boolean. The save endpoint needs a non-empty object, which `showLogo` guarantees.
 */
export function buildInvoiceBusinessPayload(values: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of FIELDS) {
    const v = values[k];
    if (typeof v !== "string") continue;
    const t = k === "address" ? v.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).join("\n") : v.trim();
    if (t) out[k] = t;
  }
  out.showLogo = values.showLogo !== false;
  return out;
}
