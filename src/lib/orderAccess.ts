// Order permission model for the admin UI. PURE (no React) so it can be unit-tested.
//
// This only decides what is SHOWN. The backend enforces every one of these keys on every route through the global
// PermissionsGuard (a hidden button is never a security control). Nothing here names a role: access always comes from
// the permission set the Super Admin configured for the signed-in user's roles (Super Admin resolves to all keys).

export interface OrderAccess {
  /** See the order list/detail (the "access order management" switch). */
  canView: boolean;
  canCreate: boolean;
  /** Edit order details / payment status. */
  canUpdate: boolean;
  canCancel: boolean;
  /** Permanently delete a cancelled order record. */
  canDelete: boolean;
  /** Restore a soft-deleted order from the Deleted Orders view (own key, separate from delete). */
  canRestore: boolean;
  /** Override item unit prices / discount / delivery charge / zone when editing an order's items. */
  canEditPricing: boolean;
  /** Bulk actions on many orders. */
  canBulk: boolean;
  /** Upload / confirm / retry third-party order imports. */
  canImport: boolean;
  /** The user can move an order between statuses in at least one way (shows the Update control). */
  canChangeStatus: boolean;
  /** The user can use the order Update dialog at all (status and/or payment/details). */
  canUseUpdateDialog: boolean;
  /** 11EK: may record / change the payment status (orders.update or orders.deliver). */
  canRecordPayment: boolean;
  /** 12C-A: print invoices, picking checklists and shipping labels (single or bulk). */
  canPrint: boolean;
}

export const STATUS_CHANGE_KEYS = [
  "orders.process",
  "orders.ship",
  "orders.deliver",
  "orders.cancel",
  "orders.return",
  "orders.refund",
  "orders.update",
] as const;

export function deriveOrderAccess(hasPermission: (key: string) => boolean): OrderAccess {
  const canChangeStatus = STATUS_CHANGE_KEYS.some((k) => hasPermission(k));
  return {
    canView: hasPermission("orders.view"),
    canCreate: hasPermission("orders.create"),
    canUpdate: hasPermission("orders.update"),
    canCancel: hasPermission("orders.cancel"),
    canDelete: hasPermission("orders.delete"),
    canRestore: hasPermission("orders.restore"),
    canEditPricing: hasPermission("orders.edit_pricing"),
    // A bulk action also needs a status permission on the server; mirroring that keeps the button honest.
    canBulk: hasPermission("orders.bulk_update") && canChangeStatus,
    canImport: hasPermission("orders.import"),
    canChangeStatus,
    canUseUpdateDialog: canChangeStatus,
    canRecordPayment: hasPermission("orders.update") || hasPermission("orders.deliver"),
    canPrint: hasPermission("orders.print"),
  };
}
