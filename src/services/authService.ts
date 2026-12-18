import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import type { AuthContext } from "@/lib/authTransport";
import { AUTH_REQUEST_TIMEOUT_MS } from "@/lib/authTransport";

export async function getAuthSession(context: AuthContext) {
  const { data } = await clientApi.get(endpoints.admin.profile, {
    timeout: AUTH_REQUEST_TIMEOUT_MS,
    headers: { "X-Auth-Context": context },
  });
  return data;
}

// The browser sends the context-specific HttpOnly refresh cookie automatically.
export async function logoutApi(context: AuthContext = "admin") {
  const { data } = await clientApi.post(endpoints.auth.logout, undefined, {
    timeout: AUTH_REQUEST_TIMEOUT_MS,
    headers: { "X-Auth-Context": context },
  });
  return data;
}
