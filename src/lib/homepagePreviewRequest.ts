export class PreviewRequestError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`Homepage preview request failed with status ${status}`);
    this.name = "PreviewRequestError";
    this.status = status;
  }
}

/** Makes exactly one bounded server-side GET; authentication stays in its HttpOnly cookie header. */
export async function requestPreviewSetting(
  fetcher: typeof fetch,
  url: URL,
  accessCookieName: string,
  accessCookie: string | undefined,
  timeoutMs: number,
): Promise<unknown> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (accessCookie !== undefined) {
    headers.Cookie = `${accessCookieName}=${encodeURIComponent(accessCookie)}`;
    headers["X-Auth-Context"] = "admin";
  }
  const response = await fetcher(url, {
    method: "GET",
    cache: "no-store",
    headers,
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new PreviewRequestError(response.status);
  return response.json();
}
