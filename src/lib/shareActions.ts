// Copy-link and native-share behaviour for the product page. Pure and dependency-injected (no window / document
// reads at import time), so clipboard, Web Share and the fallbacks can be unit-tested with fake browsers.

/**
 * The URL to copy / share for a product: the SAME canonical address the page declares in <link rel="canonical">
 * (admin override or the clean /products/<slug> URL), computed on the server and passed in as `canonical`.
 * Without a configured site URL (so no server-side canonical) the visitor's own origin + the clean product
 * path is used. Never the current address bar: that can carry ?utm_..., ?variant=... or a #fragment.
 */
export function resolveProductShareUrl(input: {
  canonical?: string | null;
  slug?: string | null;
  origin?: string | null;
}): string | null {
  const canonical = input.canonical?.trim();
  if (canonical && /^https?:\/\//i.test(canonical)) return canonical;
  const slug = input.slug?.trim();
  const origin = input.origin?.trim().replace(/\/+$/, "");
  if (!slug || !origin || !/^https?:\/\//i.test(origin)) return null;
  return `${origin}/products/${slug}`;
}

export interface ShareNavigator {
  clipboard?: { writeText?: (text: string) => Promise<void> } | null;
  share?: (data: { title?: string; text?: string; url?: string }) => Promise<void>;
  canShare?: (data: { title?: string; text?: string; url?: string }) => boolean;
}

export interface ShareEnv {
  nav: ShareNavigator;
  /** Last-resort copy for browsers without the async Clipboard API (e.g. plain http, older Safari). */
  legacyCopy?: (text: string) => boolean;
}

export type CopyResult = "copied" | "failed";
export type ShareResult = "shared" | "cancelled" | "copied" | "failed";

export async function copyText(text: string, env: ShareEnv): Promise<CopyResult> {
  try {
    if (typeof env.nav.clipboard?.writeText === "function") {
      await env.nav.clipboard.writeText(text);
      return "copied";
    }
  } catch {
    // permission denied / insecure context / document not focused: try the legacy path below
  }
  try {
    if (env.legacyCopy?.(text)) return "copied";
  } catch {
    // fall through
  }
  return "failed";
}

export interface ShareData {
  title?: string;
  text?: string;
  url: string;
}

/** True when the browser can open its native share sheet for this data. */
export function canNativeShare(data: ShareData, nav: ShareNavigator): boolean {
  if (typeof nav.share !== "function") return false;
  if (typeof nav.canShare === "function") {
    try {
      return nav.canShare(data);
    } catch {
      return false;
    }
  }
  return true;
}

/**
 * Native share sheet when supported. A visitor closing the sheet is "cancelled" (not an error: no message).
 * Any other share failure, or no Web Share support at all (most desktop browsers), falls back to copying the link.
 * `nav.share` is invoked synchronously from the click so the browser still sees the user gesture.
 */
export async function shareLink(data: ShareData, env: ShareEnv): Promise<ShareResult> {
  if (canNativeShare(data, env.nav)) {
    try {
      await env.nav.share!(data);
      return "shared";
    } catch (err) {
      if ((err as { name?: string } | null)?.name === "AbortError") return "cancelled";
      // NotAllowedError, DataError, platform quirks: still give the visitor the link
    }
  }
  return copyText(data.url, env);
}

/** DOM-based legacy copy (execCommand). Only called from the browser, with the real document. */
export function legacyCopyWithDocument(doc: Document): (text: string) => boolean {
  return (text: string) => {
    const ta = doc.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "0";
    ta.style.left = "-9999px";
    ta.style.opacity = "0";
    doc.body.appendChild(ta);
    const active = doc.activeElement as HTMLElement | null;
    try {
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      return doc.execCommand("copy");
    } finally {
      doc.body.removeChild(ta);
      active?.focus?.();
    }
  };
}
