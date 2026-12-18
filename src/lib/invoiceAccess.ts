// 12C-A-F3 - invoice permission model for the admin UI. PURE (no React) so it can be unit-tested.
//
// This only decides what is SHOWN. The backend enforces every one of these keys on every invoice route (and on invoice
// printing) through the global PermissionsGuard; a hidden button is never a security control. Nothing here names a role.

export interface InvoiceAccess {
  /** Invoice list, eligible orders, preview (invoices.view). */
  canView: boolean;
  /** Issue invoices (single / bulk) and edit the non-financial fields (invoices.manage). */
  canManage: boolean;
  /** Download invoice PDFs (invoices.export). */
  canExport: boolean;
  /** Print invoices: browser print of a preview, and the INVOICE option of bulk / single order print (invoices.print). */
  canPrint: boolean;
  /** Email invoices, single or bulk, and retry failed sends (invoices.send). */
  canSend: boolean;
  /** Attempt a delete (invoices.delete). The server always refuses an issued invoice; no UI offers it today. */
  canDelete: boolean;
}

export function deriveInvoiceAccess(hasPermission: (key: string) => boolean): InvoiceAccess {
  return {
    canView: hasPermission("invoices.view"),
    canManage: hasPermission("invoices.manage"),
    canExport: hasPermission("invoices.export"),
    canPrint: hasPermission("invoices.print"),
    canSend: hasPermission("invoices.send"),
    canDelete: hasPermission("invoices.delete"),
  };
}
