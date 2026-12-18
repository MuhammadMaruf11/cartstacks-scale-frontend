// PHASE 11EB-F - turns an API failure of the order CRUD endpoints into something a screen can act on. PURE (no imports).
//
// The backend's exception filter answers a FLAT body: { statusCode, message: string, errors?: string[], code?: string }
// (validation arrays are joined into `message` and also listed in `errors`). Older builds nested the body inside
// `message`; both shapes are read, like lib/apiError.ts (kept self-contained here so it runs under plain Node tests).

export type OrderApiErrorKind =
  | "validation" // 400 - fix the form and retry
  | "unauthorized" // 401 - the session is handled by the axios interceptor
  | "forbidden" // 403 - missing permission
  | "not_found" // 404 - missing, deleted, or an order of the other kind
  | "duplicate" // 409 DUPLICATE_EXTERNAL_ORDER
  | "conflict" // 409 - changed by someone else (expectedUpdatedAt / deleted meanwhile)
  | "server" // 5xx
  | "network" // no response
  | "unknown";

export interface OrderApiError {
  kind: OrderApiErrorKind;
  status?: number;
  code?: string;
  /** One readable sentence (or the joined problems). Never empty. */
  message: string;
  /** Individual problems when the server listed several. */
  errors: string[];
}

function readBody(err: unknown): Record<string, unknown> | undefined {
  const data = (err as { response?: { data?: unknown } })?.response?.data;
  if (!data || typeof data !== "object") return undefined;
  const inner = (data as Record<string, unknown>).message;
  if (inner && typeof inner === "object" && !Array.isArray(inner)) return { ...(data as Record<string, unknown>), ...(inner as Record<string, unknown>) };
  return data as Record<string, unknown>;
}

export function describeOrderApiError(err: unknown, fallback: string): OrderApiError {
  const status = (err as { response?: { status?: number } })?.response?.status;
  const body = readBody(err);
  let errors: string[] = [];
  let message = "";
  if (body) {
    const m = body.message;
    if (Array.isArray(m)) {
      errors = m.map((x) => String(x));
      message = errors.join(", ");
    } else if (typeof m === "string") message = m;
    if (Array.isArray(body.errors) && body.errors.length) errors = (body.errors as unknown[]).map((x) => String(x));
  }
  if (!errors.length && message) errors = [message];
  const code = typeof body?.code === "string" && body.code ? (body.code as string) : undefined;

  let kind: OrderApiErrorKind = "unknown";
  if (status === undefined) kind = (err as { request?: unknown })?.request !== undefined || (err as { code?: string })?.code === "ERR_NETWORK" ? "network" : "unknown";
  else if (status === 400 || status === 422) kind = "validation";
  else if (status === 401) kind = "unauthorized";
  else if (status === 403) kind = "forbidden";
  else if (status === 404) kind = "not_found";
  else if (status === 409) kind = code === "DUPLICATE_EXTERNAL_ORDER" ? "duplicate" : "conflict";
  else if (status >= 500) kind = "server";

  if (!message) {
    message =
      kind === "network"
        ? "Could not reach the server. Check your connection and try again."
        : kind === "forbidden"
          ? "You don't have permission to do this."
          : kind === "server"
            ? "The server hit an unexpected error. Nothing was changed - try again in a moment."
            : fallback;
  }
  // the raw guard token is not meant for people
  if (kind === "forbidden" && /^(PERMISSION_DENIED|ROLE_NOT_ALLOWED)\b/.test(message)) message = "You don't have permission to do this.";
  return { kind, status, code, message, errors };
}

/** Which form field a server problem sentence is about (best effort, for inline display); undefined = show as a banner line. */
export function fieldOfServerProblem(message: string): string | undefined {
  const m = /^(?:shippingAddressSnapshot\.)?(customerName|customerPhone|customerEmail|shippingAddress|sourceName|sourceUrl|externalOrderId|discountAmount|deliveryCharge|paymentMethod|externalStatus|externalPaymentStatus|total)\b/.exec(message.trim());
  return m?.[1];
}
