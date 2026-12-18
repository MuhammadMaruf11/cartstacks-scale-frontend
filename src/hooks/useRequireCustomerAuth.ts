"use client";

import { useCustomerSession } from "@/hooks/useCustomerSession";

// The shared /account layout owns guest redirects and session error UI. This
// hook only exposes the shared query's loading state to pages with a skeleton;
// it must not issue a second redirect with a less complete return URL.
export function useRequireCustomerAuth() {
  const session = useCustomerSession();
  return { isChecking: session.isLoading };
}
