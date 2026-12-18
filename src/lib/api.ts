import siteConfig from "@/config/site.config";

/**
 * Same message as before (existing callers only read `.message`), plus the HTTP
 * status so server components can tell a real 404 from a transient failure.
 */
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

interface ApiOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>;
}

export async function api<T>(path: string, options?: ApiOptions): Promise<T> {
  const url = new URL(path, siteConfig.baseUrl);

  if (options?.params) {
    for (const [key, value] of Object.entries(options.params)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
  }

  const { params: _params, ...fetchOptions } = options ?? {};

  const res = await fetch(url.toString(), {
    ...fetchOptions,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers || {}),
    },
  });

  const text = await res.text();

  if (!res.ok) {
    throw new ApiError(
      `API Error: ${res.status} ${res.statusText} | URL: ${url.toString()} | Response: ${text}`,
      res.status,
    );
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`Invalid JSON response from ${url.toString()}: ${text}`);
  }
}
