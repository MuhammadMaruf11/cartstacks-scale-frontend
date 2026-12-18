// Absolute http(s) origin only, no trailing slash ("" when unset/invalid).
const normalizeOrigin = (v?: string) => {
  const t = (v ?? "").trim().replace(/\/+$/, "");
  return /^https?:\/\/[^\s/]+(?::\d+)?$/i.test(t) ? t : "";
};

const siteConfig = {
  // BACKEND API origin (server-side / browser). NOT the storefront address —
  // `publicBaseUrl` is what the browser calls the API on (axios baseURL, SSE,
  // invoice download, token refresh), so never use it to build page URLs.
  baseUrl: process.env.NEXT_PRIVATE_BASE_URL || "",
  publicBaseUrl: process.env.NEXT_PUBLIC_BASE_URL || "",

  // PUBLIC STOREFRONT origin (e.g. https://shop.example.com) — used for
  // canonical links, Open Graph URLs, robots.txt and sitemap.xml. Set
  // NEXT_PUBLIC_SITE_URL in production. When unset, canonical/OG URLs are
  // omitted and the sitemap is EMPTY (relative <loc> URLs are invalid; the API origin is
  // deliberately NOT used as a fallback — it is a different host).
  siteUrl: normalizeOrigin(process.env.NEXT_PUBLIC_SITE_URL),

  // Single source of truth for the app version shown in the footer and on
  // /docs (see components/common/Footer and app/(pages)/docs). Bump this
  // one line for each release — nothing else should hardcode a version
  // string. Not read from an env var on purpose: it's a release artifact,
  // not per-environment config, and this way it can't drift between
  // environments that forgot to set it.
  // Keep equal to the version in app/(pages)/docs/_components/docsData.ts.
  // This is the V1 RELEASE CANDIDATE label — not an approved release.
  // Change it only when the owner approves a release (see docsData.ts).
  appVersion: "1.0.0-rc.1",
};

export default siteConfig;
