const PLACEHOLDER_HOSTS = new Set(["example.com", "example.org", "example.net", "localhost"]);

/** Returns a safe configured social destination, or null for empty/invalid placeholder values. */
export function configuredSocialUrl(raw: unknown, allowPhone = false): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value || /^(?:#|javascript:|todo$|tbd$|placeholder$|your[-_ ]?url$)/i.test(value)) return null;

  if (allowPhone && /^\+?[\d\s()-]{7,24}$/.test(value)) {
    const digits = value.replace(/\D/g, "");
    return digits.length >= 7 && digits.length <= 20 ? `https://wa.me/${digits}` : null;
  }

  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname || PLACEHOLDER_HOSTS.has(url.hostname.toLowerCase())) return null;
    if (/\b(?:placeholder|your[-_ ]?link|example\.com)\b/i.test(`${url.hostname}${url.pathname}`)) return null;
    return url.toString();
  } catch {
    return null;
  }
}
