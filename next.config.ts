import type { NextConfig } from "next";

export const PRIVATE_PATHS = [
  "/admin",
  "/account",
  "/checkout",
  "/order-confirmation",
  "/login",
  "/api",
  "/wishlist",
  "/track-order",
  "/homepage-preview",
  "/docs",
  "/unsubscribe",
];

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
];

type ImageHostResolution = { wildcard: boolean; hosts: string[] };

const HOST_RE = /^(?:\*\.)?(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i;

export function resolveImageHosts(
  env: Record<string, string | undefined>,
  phase: string,
): ImageHostResolution {
  // Local development keeps the convenient wildcard. Production builds must
  // explicitly enumerate HTTPS image origins or consciously opt into the old
  // open image proxy with IMAGE_ALLOW_ANY_HOST=true.
  if (phase === "phase-development-server")
    return { wildcard: true, hosts: [] };

  const raw = (env.IMAGE_REMOTE_HOSTS ?? "").trim();
  const allowAny = env.IMAGE_ALLOW_ANY_HOST === "true";
  const hosts = raw
    ? raw
        .split(",")
        .map((h) => h.trim().toLowerCase())
        .filter(Boolean)
    : [];

  if (allowAny && hosts.length) {
    throw new Error(
      "Set either IMAGE_REMOTE_HOSTS or IMAGE_ALLOW_ANY_HOST=true, not both.",
    );
  }
  if (allowAny) return { wildcard: true, hosts: [] };
  if (!hosts.length) {
    throw new Error(
      "Production image optimisation is locked down. Set IMAGE_REMOTE_HOSTS to a comma-separated list of trusted image hostnames (for example res.cloudinary.com,i.ytimg.com), or explicitly set IMAGE_ALLOW_ANY_HOST=true to accept the open image proxy risk.",
    );
  }

  const invalid = hosts.filter((host) => !HOST_RE.test(host));
  if (invalid.length) {
    throw new Error(
      `invalid entries in IMAGE_REMOTE_HOSTS: ${invalid.join(", ")}. Use hostnames only; no scheme, path, port, whitespace or bare wildcard.`,
    );
  }
  if (new Set(hosts).size !== hosts.length) {
    throw new Error("IMAGE_REMOTE_HOSTS contains duplicate hostnames.");
  }
  return { wildcard: false, hosts };
}

const BUILD_PHASE = "phase-production-build";

export type SiteUrlResolution = {
  siteUrl: string;
  problem: string | null;
  allowedMissing: boolean;
};

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const ORIGIN_RE = /^(https?):\/\/(\[[0-9a-f:]+\]|[^\s/?#:@]+)(?::(\d{1,5}))?$/i;
const normOrigin = (v?: string) =>
  (v ?? "").trim().replace(/\/+$/, "").toLowerCase();

/**
 * NEXT_PUBLIC_SITE_URL = the STOREFRONT's public origin (canonical links, Open Graph, robots.txt, sitemap.xml).
 * A production BUILD is blocked when it is missing or wrong, because every canonical URL and the whole sitemap depend on it
 * (see Dockerfile). Local development and `next start` are never blocked. ALLOW_MISSING_SITE_URL=true (that exact string)
 * is the explicit opt-out for a staging image that must not be indexed.
 */
export function resolveSiteUrl(
  env: Record<string, string | undefined>,
  phase: string,
): SiteUrlResolution {
  const raw = (env.NEXT_PUBLIC_SITE_URL ?? "").trim();
  const building = phase === BUILD_PHASE;
  const block = (problem: string, detail: string): never => {
    throw new Error(
      `Production build blocked: NEXT_PUBLIC_SITE_URL ${problem}. ${detail}`,
    );
  };

  if (!raw) {
    if (building && env.ALLOW_MISSING_SITE_URL === "true") {
      console.warn(
        "[next.config] NEXT_PUBLIC_SITE_URL is not set and ALLOW_MISSING_SITE_URL=true: building with NO canonical URLs and an EMPTY sitemap. Do not index this build.",
      );
      return { siteUrl: "", problem: "is not set", allowedMissing: true };
    }
    if (building) {
      block(
        "is not set",
        "Set it to the storefront's public https origin, e.g. docker build --build-arg NEXT_PUBLIC_SITE_URL=https://shop.example.com . " +
          "For a staging image that must not be indexed, pass ALLOW_MISSING_SITE_URL=true instead.",
      );
    }
    return { siteUrl: "", problem: "is not set", allowedMissing: false };
  }

  const value = raw.replace(/\/+$/, "");
  const m = ORIGIN_RE.exec(value);
  let problem: string | null = null;
  let detail = "";
  if (!m) {
    problem = "must be a bare origin";
    detail = `Use scheme + host (+ optional port) only, e.g. https://shop.example.com — no path, query, spaces or missing scheme. Got "${raw}".`;
  } else if (
    m[1].toLowerCase() === "http" &&
    !LOCAL_HOSTS.has(m[2].toLowerCase())
  ) {
    problem = "must use https";
    detail = `Plain http is only accepted for localhost. Got "${raw}".`;
  } else {
    const o = normOrigin(value);
    if (
      o &&
      [env.NEXT_PUBLIC_BASE_URL, env.NEXT_PRIVATE_BASE_URL].some(
        (api) => normOrigin(api) === o,
      )
    ) {
      problem = "is the same as the API origin";
      detail =
        "NEXT_PUBLIC_SITE_URL must be the STOREFRONT address, not the backend API's; canonical links and the sitemap would point at the API.";
    }
  }
  if (problem) {
    if (building) block(problem, detail);
    console.warn(`[next.config] NEXT_PUBLIC_SITE_URL ${problem}. ${detail}`);
    return { siteUrl: "", problem, allowedMissing: false };
  }
  return { siteUrl: value, problem: null, allowedMissing: false };
}

export function nextConfig(phase: string): NextConfig {
  resolveSiteUrl(process.env, phase);
  const resolved = resolveImageHosts(process.env, phase);
  const remotePatterns = resolved.wildcard
    ? [{ protocol: "https" as const, hostname: "**" }]
    : resolved.hosts.map((hostname) => ({
        protocol: "https" as const,
        hostname,
      }));

  return {
    reactCompiler: true,
    output: "standalone",
    poweredByHeader: false,
    images: { remotePatterns },

    async headers() {
      const isProd = process.env.NODE_ENV === "production";
      const headersList = [
        ...securityHeaders,
        ...(isProd
          ? [
              {
                key: "Strict-Transport-Security",
                value: "max-age=31536000; includeSubDomains",
              },
            ]
          : []),
      ];

      return [
        { source: "/:path*", headers: headersList },
        ...PRIVATE_PATHS.flatMap((p) => [
          {
            source: p,
            headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
          },
          {
            source: `${p}/:path*`,
            headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
          },
        ]),
      ];
    },
  };
}

const config = (phase: string): NextConfig => nextConfig(phase);

export default config;
