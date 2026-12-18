"use client";

import { usePermissions } from "./usePermissions";

// Newsletter permission gating for the admin UI. This only decides what is SHOWN: the backend enforces every
// permission on every route (a hidden button is never a security control). SUPER_ADMIN / system roles hold all keys.
export function useNewsletterAccess() {
  const { hasPermission, isLoading } = usePermissions();
  return {
    isLoading,
    canView: hasPermission("newsletter.view"),
    canManageContacts: hasPermission("newsletter.manage_contacts"),
    canManageManual: hasPermission("newsletter.manage_manual_recipients"),
    canManageCampaigns: hasPermission("newsletter.manage_campaigns"),
    canSend: hasPermission("newsletter.send"),
    canManageConsent: hasPermission("newsletter.manage_consent"),
    canViewAudit: hasPermission("newsletter.view_audit"),
    canManageProviders: hasPermission("newsletter.manage_providers"),
    // PHASE 12B: CSV import / export need their own key AND newsletter.manage_contacts (the backend requires both)
    canImportContactsCsv: hasPermission("newsletter.import_contacts") && hasPermission("newsletter.manage_contacts"),
    canExportContactsCsv: hasPermission("newsletter.export_contacts") && hasPermission("newsletter.manage_contacts"),
  };
}
