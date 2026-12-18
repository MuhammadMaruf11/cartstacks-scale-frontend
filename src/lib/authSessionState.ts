import type { QueryClient } from "@tanstack/react-query";
import type { AuthContext } from "@/lib/authTransport";

type QueryKey = readonly unknown[];

export function isPrivateQueryForContext(queryKey: QueryKey, context: AuthContext): boolean {
  const [root, area] = queryKey;
  if (context === "customer") {
    return root === "account" || root === "wishlist" ||
      (root === "reviews" && ["mine", "pending", "eligibility"].includes(String(area)));
  }
  return (root === "admin" && area === "me") || root === "rbac";
}

/** Clear identity-bound data for one context while preserving the other session's live query. */
export function clearAuthContextQueries(queryClient: QueryClient, context: AuthContext): void {
  const sessionKey = context === "customer" ? ["account", "profile"] : ["auth-session", "admin"];
  queryClient.removeQueries({
    predicate: (query) => isPrivateQueryForContext(query.queryKey, context) &&
      !(query.queryKey.length === sessionKey.length && query.queryKey.every((part, index) => part === sessionKey[index])),
  });
  // Updating this key in place keeps active observers from being stranded on a
  // removed query and gives route guards an immediate unauthenticated state.
  queryClient.setQueryData(sessionKey, null);
}

export function dispatchAuthSessionEnded(context: AuthContext): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("bikubuy:session-ended", { detail: { context } }));
  }
}
