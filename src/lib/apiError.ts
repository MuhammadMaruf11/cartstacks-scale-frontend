/**
 * API ERROR CONTRACT (Pre-V1 stabilization)
 *
 * The backend's exception filter now returns a FLAT body:
 *   { statusCode, path, timestamp, message: string, errors?: string[],
 *     code?: string, …structured fields (details, references, canAutoAssociate…) }
 * `message` is always a string and `code` is a machine-readable identifier
 * (e.g. ROLE_NOT_ALLOWED, PERMISSION_DENIED, SHOP_RELATION_MISMATCH).
 *
 * Older backend builds (and any not-yet-migrated caller) used a NESTED body —
 * `message` was Nest's whole body object. These helpers accept BOTH shapes so a
 * frontend/backend deployed one after the other keeps working. New code should
 * use these helpers instead of reading `response.data.message` directly.
 */
export function apiErrorBody(err: any): Record<string, any> | undefined {
  const data = err?.response?.data;
  if (!data || typeof data !== "object") return undefined;
  const inner = data.message;
  // legacy nested body: merge so fields from either level are reachable
  if (inner && typeof inner === "object" && !Array.isArray(inner)) return { ...data, ...inner };
  return data;
}

const CODE_TOKEN = /^([A-Z][A-Z0-9_]{2,})(?::|$)/;

/** Machine-readable error code (explicit `code`, else a leading UPPER_SNAKE token in `message`). */
export function apiErrorCode(err: any): string | undefined {
  const body = apiErrorBody(err);
  if (!body) return undefined;
  if (typeof body.code === "string" && body.code) return body.code;
  return typeof body.message === "string" ? CODE_TOKEN.exec(body.message)?.[1] : undefined;
}

// Raw guard tokens are not meant to be shown to people.
const FRIENDLY: Record<string, string> = {
  ROLE_NOT_ALLOWED: "You don't have access to this area.",
  PERMISSION_DENIED: "You don't have permission to do this.",
};

export function apiErrorMessage(err: any, fallback: string): string {
  const body = apiErrorBody(err);
  let m: unknown = body?.message;
  if (Array.isArray(m)) m = m.join(", ");
  const status = apiErrorStatus(err);
  // Unexpected server failures must not surface exception detail even when a proxy/backend
  // returns a message field. Expected 4xx validation and business messages remain available.
  if (status !== undefined && status >= 500) m = undefined;
  let message = typeof m === "string" && m ? m : fallback;
  const code = apiErrorCode(err);
  if (code && FRIENDLY[code] && message.startsWith(code)) message = FRIENDLY[code];
  const requestId = apiRequestId(err);
  return requestId ? `${message} (Support reference: ${requestId})` : message;
}

export function apiErrorStatus(err: any): number | undefined {
  return err?.response?.status;
}

/** Safe server-generated correlation id for support. Never reads response internals. */
export function apiRequestId(err: any): string | undefined {
  const headers = err?.response?.headers;
  const value = typeof headers?.get === "function"
    ? headers.get("x-request-id")
    : headers?.["x-request-id"] ?? headers?.["X-Request-Id"];
  return typeof value === "string" && /^[A-Za-z0-9_-]{8,80}$/.test(value) ? value : undefined;
}
