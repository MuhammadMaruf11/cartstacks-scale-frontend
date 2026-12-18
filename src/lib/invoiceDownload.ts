// The API wraps every successful response as { success: true, data: <payload> }
// (see TransformInterceptor on the backend), and clientApi hands back the raw
// axios response — so the token lives at response.data.data.token, NOT at
// response.data.token. Reading the unwrapped level was the cause of
// GET /v1/invoices/download/undefined.
//
// This is the only place that reads the token, and it refuses to return
// anything that is not a non-empty string, so a download URL can never be
// built from `undefined`.
export function extractDownloadToken(body: unknown): string {
  const b = body as { data?: { token?: unknown }; token?: unknown } | null | undefined;
  const token = b?.data?.token ?? b?.token;
  if (typeof token !== "string" || token.trim() === "") {
    throw new Error("The invoice download link could not be created. Please try again.");
  }
  return token;
}

export function buildInvoiceDownloadUrl(baseUrl: string, token: string): string {
  if (!token) throw new Error("Missing invoice download token");
  return `${baseUrl}/v1/invoices/download/${encodeURIComponent(token)}`;
}
