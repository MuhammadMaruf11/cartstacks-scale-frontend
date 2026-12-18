import "server-only";

import { buildDefaultLayout } from "@/components/Home/layout/defaultLayout";
import { sanitizeLayout } from "@/components/Home/layout/registry";
import {
  HOME_LAYOUT_DRAFT_KEY,
  HOME_LAYOUT_KEY,
  type HomeLayout,
} from "@/components/Home/layout/types";
import siteConfig from "@/config/site.config";
import { AUTH_COOKIES } from "@/lib/authTokens";
import { AUTH_REQUEST_TIMEOUT_MS } from "@/lib/authTransport";
import endpoints from "@/lib/endpoints";
import { loadHomepageLayout, unwrapSettingValue } from "@/lib/homepageLayoutFallback";
import { PreviewRequestError, requestPreviewSetting } from "@/lib/homepagePreviewRequest";

/** Loads the admin draft on the server. The HttpOnly cookie is never sent to client props. */
export async function loadHomepagePreviewLayout(
  adminAccessCookie: string,
): Promise<{ layout: HomeLayout; source: "draft" | "published" | "default" }> {
  if (!siteConfig.baseUrl) throw new Error("The server API origin is not configured.");

  const readSetting = async (path: string, authenticated = false): Promise<unknown> => {
    const raw = await requestPreviewSetting(
      fetch,
      new URL(path, siteConfig.baseUrl),
      AUTH_COOKIES.admin.access,
      authenticated ? adminAccessCookie : undefined,
      AUTH_REQUEST_TIMEOUT_MS,
    );
    try {
      return unwrapSettingValue(raw);
    } catch {
      throw new Error("The Homepage setting response was invalid.");
    }
  };

  return loadHomepageLayout({
    readDraft: () => readSetting(endpoints.settings.getByKey(HOME_LAYOUT_DRAFT_KEY), true),
    readPublished: () => readSetting(endpoints.settings.getPublicByKey(HOME_LAYOUT_KEY)),
    readLegacy: () => readSetting(endpoints.settings.getPublicByKey("product_sections")),
    isMissing: (error) => error instanceof PreviewRequestError && error.status === 404,
    parseLayout: (value) => {
      if (value === null || value === undefined) return null;
      const layout = sanitizeLayout(value);
      if (!layout) throw new Error("The Homepage layout response was invalid.");
      return layout;
    },
    parseLegacy: (value) => {
      if (!isRecord(value) || !Array.isArray(value.sections) || value.sections.some((section) =>
        !isRecord(section) ||
        typeof section.id !== "string" ||
        typeof section.title !== "string" ||
        typeof section.filterType !== "string" ||
        (section.sortIndex !== undefined && typeof section.sortIndex !== "number") ||
        (section.status !== undefined && section.status !== "active" && section.status !== "inactive")
      )) {
        throw new Error("The legacy Homepage sections response was invalid.");
      }
      return value;
    },
    buildDefault: (legacy) => buildDefaultLayout(legacy ?? undefined),
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
