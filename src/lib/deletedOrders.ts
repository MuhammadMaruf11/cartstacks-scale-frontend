// Deleted Orders (trash) view helpers — Phase 11CC UI. PURE (no React) so it can be unit-tested.

/** Query params for the trash list (GET /orders/deleted, which only ever returns deleted orders), newest first. */
export function deletedOrdersParams(page: number, limit: number, search?: string) {
  return { page, limit, search: search?.trim() || undefined, sortBy: "createdAt" as const, sortOrder: "desc" as const };
}

/** The trash list needs orders.restore OR orders.delete (same any-of rule as the server route; plain orders.view is not enough). */
export function canViewDeletedOrders(access: { canRestore: boolean; canDelete: boolean }): boolean {
  return access.canRestore || access.canDelete;
}

/** "Deleted by" cell: the resolved name, a neutral label when the user no longer exists, or a dash. */
export function deletedByLabel(row: { deletedByName?: string | null; deletedById?: string | null }): string {
  if (row.deletedByName) return row.deletedByName;
  return row.deletedById ? "Unknown user" : "—";
}

/** Operational actions (status, payment, items, refund, invoice, receipt) are never offered on a deleted order. */
export function isOrderDeleted(order: { deletedAt?: string | null } | null | undefined): boolean {
  return !!order?.deletedAt;
}

/** Restore is offered only to users holding orders.restore, and only for a row that really is deleted. */
export function canRestoreRow(row: { deletedAt?: string | null }, canRestore: boolean): boolean {
  return canRestore && !!row.deletedAt;
}
