// Delete / restore error messages — Phase 11ED-A. PURE (no React, no imports) so it can be unit-tested.
// The server stays the authority; this only turns its status code into a message the admin can act on.
// Where the server sent its own message (e.g. "Only cancelled orders can be deleted") that wording is kept.

export type OrderLifecycleAction = "delete" | "restore";

const VERB: Record<OrderLifecycleAction, string> = { delete: "delete", restore: "restore" };

export function lifecycleErrorMessage(
  status: number | undefined,
  serverMessage: string | null | undefined,
  action: OrderLifecycleAction,
): string {
  const v = VERB[action];
  const own = (serverMessage ?? "").trim();
  switch (status) {
    case 403:
      return `You don't have permission to ${v} orders (needs the “orders.${action}” permission).`;
    case 404:
      return `This order no longer exists or is not available. The list has been refreshed.`;
    case 409:
      return own
        ? `${own} The list has been refreshed.`
        : action === "delete"
          ? "This order was already deleted or changed by someone else. The list has been refreshed."
          : "This order was already restored or changed by someone else. The list has been refreshed.";
    case 400:
    case 422:
      return own || `The order could not be ${action === "delete" ? "deleted" : "restored"}. Check the details and try again.`;
    default:
      return own || `Failed to ${v} the order`;
  }
}
