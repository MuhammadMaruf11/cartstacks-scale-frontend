// P6: the contact page rendered the admin-supplied "Google Map embed" HTML
// verbatim with dangerouslySetInnerHTML — any markup pasted there (script,
// onload handlers, other iframes) executed for every visitor. Only the
// iframe `src` is extracted, validated as a Google Maps embed URL, and the
// iframe is rebuilt by React with fixed attributes.
export function extractGoogleMapEmbedSrc(html: unknown): string | null {
  if (typeof html !== "string" || html.length > 5000) return null;
  const m = html.match(/<iframe[^>]*?\ssrc\s*=\s*(?:"([^"]+)"|'([^']+)')/i);
  const raw = m?.[1] ?? m?.[2];
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw.replace(/&amp;/g, "&"));
  } catch {
    return null;
  }
  const hostOk = url.hostname === "www.google.com" || url.hostname === "maps.google.com";
  if (url.protocol !== "https:" || !hostOk || !url.pathname.startsWith("/maps")) return null;
  return url.href;
}
