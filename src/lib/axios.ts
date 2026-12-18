import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";
import siteConfig from "@/config/site.config";
import endpoints from "@/lib/endpoints";
import { apiErrorCode, apiErrorStatus } from "@/lib/apiError";
import { dispatchAuthSessionEnded } from "@/lib/authSessionState";
import { getAuthContext, loginPathFor } from "@/lib/authTokens";
import {
  authContextFromHeaders,
  authContextHeaders,
  coordinateRefresh,
  getCsrfToken,
  invalidateCsrfToken,
  isUnsafeMethod,
  AUTH_REQUEST_TIMEOUT_MS,
  type AuthContext,
} from "@/lib/authTransport";

type RetryableConfig = InternalAxiosRequestConfig & { _retry?: boolean; _csrfRetried?: boolean };

export const clientApi = axios.create({
  baseURL: siteConfig.publicBaseUrl,
  headers: { "Content-Type": "application/json" },
  withCredentials: true,
});

// This instance has no auth interceptors. Refresh cookies are sent by the
// browser and are never read or copied into JavaScript.
const sessionApi = axios.create({
  baseURL: siteConfig.publicBaseUrl,
  headers: { "Content-Type": "application/json" },
  withCredentials: true,
});

export function currentContext(): AuthContext {
  if (typeof window === "undefined") return "customer";
  return getAuthContext(window.location.pathname);
}

function isSessionEndpoint(url?: string): boolean {
  return !!url && [
    endpoints.auth.login,
    endpoints.auth.adminLogin,
    endpoints.auth.register,
    endpoints.auth.logout,
    endpoints.auth.refreshToken,
    endpoints.auth.googleExchange,
    endpoints.auth.googleLink,
  ].some((path) => url.includes(path));
}

function endSession(context: AuthContext): void {
  dispatchAuthSessionEnded(context);
}

function redirectProtectedPageAfterExpiry(context: AuthContext, reason: "expired" | "invalid"): void {
  if (typeof window === "undefined") return;
  const { pathname, search } = window.location;
  const protectedPath = context === "admin"
    ? pathname.startsWith("/admin")
    : pathname === "/account" || pathname.startsWith("/account/");
  if (!protectedPath) return;

  const loginPath = loginPathFor(context);
  const params = pathname === loginPath
    ? new URLSearchParams(search)
    : new URLSearchParams();
  if (pathname !== loginPath) params.set("callbackUrl", `${pathname}${search}`);
  params.set("session", reason);
  window.location.replace(`${loginPath}?${params.toString()}`);
}

async function performRefresh(context: AuthContext): Promise<void> {
  const issue = async () => {
    const token = await getCsrfToken(siteConfig.publicBaseUrl);
    await sessionApi.post(endpoints.auth.refreshToken, undefined, {
      withCredentials: true,
      timeout: AUTH_REQUEST_TIMEOUT_MS,
      headers: authContextHeaders(context, token),
    });
  };

  try {
    await issue();
  } catch (error) {
    if (apiErrorCode(error) === "CSRF_TOKEN_INVALID") {
      invalidateCsrfToken();
      await issue();
      return;
    }
    if ((apiErrorStatus(error) === 401 || apiErrorStatus(error) === 403) && apiErrorCode(error) !== "AUTH_SESSION_MISSING") {
      endSession(context);
      redirectProtectedPageAfterExpiry(context, apiErrorStatus(error) === 401 ? "expired" : "invalid");
    }
    throw error;
  }
}

/** Rotates the HttpOnly refresh cookie; it never returns or stores access/refresh token values. */
export function refreshAccessToken(context: AuthContext): Promise<void> {
  return coordinateRefresh(context, () => performRefresh(context));
}

clientApi.interceptors.request.use(async (config) => {
  config.withCredentials = true;
  const context = authContextFromHeaders(config.headers, currentContext());
  config.headers.set("X-Auth-Context", context);
  if (isUnsafeMethod(config.method)) {
    const csrf = await getCsrfToken(siteConfig.publicBaseUrl);
    config.headers.set("X-CSRF-Token", csrf);
  }
  return config;
});

clientApi.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetryableConfig | undefined;
    if (!original) return Promise.reject(error);

    // The signed double-submit cookie can expire or be renewed by another tab.
    // Bootstrap a fresh token once, then replay the original operation once.
    if (apiErrorCode(error) === "CSRF_TOKEN_INVALID" && !original._csrfRetried) {
      original._csrfRetried = true;
      invalidateCsrfToken();
      try {
        original.headers.set("X-CSRF-Token", await getCsrfToken(siteConfig.publicBaseUrl));
        return clientApi(original);
      } catch (csrfError) {
        return Promise.reject(csrfError);
      }
    }

    if (apiErrorStatus(error) !== 401 || original._retry || isSessionEndpoint(original.url)) {
      return Promise.reject(error);
    }

    original._retry = true;
    const context = authContextFromHeaders(original.headers, currentContext());
    try {
      await refreshAccessToken(context);
      // The browser has applied Set-Cookie before the refresh promise resolves.
      return clientApi(original);
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  },
);
