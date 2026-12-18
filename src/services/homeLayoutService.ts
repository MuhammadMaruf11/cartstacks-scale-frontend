/* eslint-disable @typescript-eslint/no-explicit-any */
import { buildDefaultLayout } from "@/components/Home/layout/defaultLayout";
import { sanitizeLayout } from "@/components/Home/layout/registry";
import {
  HOME_LAYOUT_DRAFT_KEY,
  HOME_LAYOUT_KEY,
  type HomeLayout,
} from "@/components/Home/layout/types";
import { settingsService } from "@/services/settingsService";
import { getPublicSetting } from "@/services/settingsPublicService";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { AUTH_REQUEST_TIMEOUT_MS } from "@/lib/authTransport";
import { loadHomepageLayout, unwrapSettingValue } from "@/lib/homepageLayoutFallback";

// SERVER-SIDE reads of the Homepage layout. (Admin read/write/publish from the
// browser lives in services/homeLayoutAdminService.ts.)

/** Published layout, or null when none has been published / it is unusable. */
export async function getPublishedLayoutOrNull(): Promise<HomeLayout | null> {
  const raw = await getPublicSetting(HOME_LAYOUT_KEY);
  return sanitizeLayout(raw);
}

/**
 * The layout the PUBLIC Homepage renders. Falls back to the default layout —
 * today's Homepage, built from the existing product_sections setting — when
 * nothing valid is published, so a missing/invalid config never breaks "/".
 */
export async function getPublishedLayout(): Promise<HomeLayout> {
  const published = await getPublishedLayoutOrNull();
  if (published) return published;
  return buildDefaultLayout(await getPublicSetting("product_sections"));
}

/**
 * The DRAFT layout for the admin preview. The draft key is admin-only, so it
 * is read with the admin's cookie-authenticated browser request. Falls back to the
 * published layout, then to the default.
 */
export async function getDraftLayout(signal?: AbortSignal): Promise<{ layout: HomeLayout; source: "draft" | "published" | "default" }> {
  return loadHomepageLayout({
    readDraft: async () => {
      const { data } = await clientApi.get(endpoints.settings.getByKey(HOME_LAYOUT_DRAFT_KEY), {
        headers: { "X-Auth-Context": "admin" },
        signal,
        timeout: AUTH_REQUEST_TIMEOUT_MS,
      });
      return unwrapSettingValue(data);
    },
    readPublished: async () => unwrapSettingValue(
      await settingsService.getPublicByKey(HOME_LAYOUT_KEY, signal, AUTH_REQUEST_TIMEOUT_MS),
    ),
    readLegacy: async () => unwrapSettingValue(
      await settingsService.getPublicByKey("product_sections", signal, AUTH_REQUEST_TIMEOUT_MS),
    ),
    isMissing: (error) => (error as { response?: { status?: number } })?.response?.status === 404,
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
