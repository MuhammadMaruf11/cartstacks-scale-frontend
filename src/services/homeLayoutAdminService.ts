/* eslint-disable @typescript-eslint/no-explicit-any */
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { buildDefaultLayout } from "@/components/Home/layout/defaultLayout";
import { sanitizeLayout } from "@/components/Home/layout/registry";
import {
  HOME_LAYOUT_DRAFT_KEY,
  HOME_LAYOUT_KEY,
  type HomeLayout,
  type HomeSectionInstance,
} from "@/components/Home/layout/types";
import { settingsService } from "@/services/settingsService";
import siteConfig from "@/config/site.config";
import { getCsrfToken } from "@/lib/authTransport";

// BROWSER-SIDE (admin) access to the Homepage layout: load draft / published,
// save the draft, publish. Storage is the existing generic settings API —
//   homepage_layout_draft  admin-only  (never served publicly)
//   homepage_layout        published   (public allowlist, see backend note)
// `product_sections` is only ever READ (to seed the default), never written.

export class LayoutConflictError extends Error {
  constructor() {
    super("The draft was changed somewhere else since you opened it.");
    this.name = "LayoutConflictError";
  }
}

async function readKey(key: string, signal?: AbortSignal): Promise<any | null> {
  try {
    const res = await settingsService.getByKey(key, signal);
    return res?.data?.value ?? res?.value ?? null;
  } catch (err: any) {
    if (err?.response?.status === 404) return null;
    throw err;
  }
}

export interface LoadedLayouts {
  /** What the builder starts from: draft → published → default. */
  working: HomeLayout;
  source: "draft" | "published" | "default";
  published: HomeLayout | null;
  draftRevision: number;
  /** Sections created in Settings → Product Sections (legacy list); the builder can import them. */
  legacySections: LegacyProductSection[];
}

export interface LegacyProductSection {
  id: string;
  title: string;
  filterType: string;
  categoryId?: string;
  sortIndex?: number;
  status?: "active" | "inactive";
}

export const legacySectionLayoutId = (id: string) => `legacy-${String(id).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 50)}`;

async function readLegacySections(signal?: AbortSignal): Promise<{ raw: unknown; sections: LegacyProductSection[] }> {
  try {
    const raw = await readKey("product_sections", signal);
    const list = (raw as { sections?: LegacyProductSection[] } | null)?.sections;
    return {
      raw,
      sections: Array.isArray(list) ? list.filter((x) => x && typeof x.id === "string" && x.id) : [],
    };
  } catch (err) {
    if (signal?.aborted) throw err;
    return { raw: null, sections: [] };
  }
}

export async function loadLayouts(signal?: AbortSignal): Promise<LoadedLayouts> {
  const [draftRaw, publishedRaw] = await Promise.all([
    readKey(HOME_LAYOUT_DRAFT_KEY, signal),
    readKey(HOME_LAYOUT_KEY, signal),
  ]);
  const draft = sanitizeLayout(draftRaw);
  const published = sanitizeLayout(publishedRaw);
  const legacyConfig = await readLegacySections(signal);
  const legacySections = legacyConfig.sections;
  if (draft) return { working: draft, source: "draft", published, draftRevision: draft.revision, legacySections };
  if (published) {
    return { working: published, source: "published", published, draftRevision: 0, legacySections };
  }
  return {
    working: buildDefaultLayout(legacyConfig.raw),
    source: "default",
    published: null,
    draftRevision: 0,
    legacySections,
  };
}

/** Saves the draft. Throws LayoutConflictError if someone else saved meanwhile. */
export async function saveDraft(
  sections: HomeSectionInstance[],
  baseRevision: number,
  opts: { force?: boolean } = {},
): Promise<HomeLayout> {
  const current = sanitizeLayout(await readKey(HOME_LAYOUT_DRAFT_KEY));
  if (!opts.force && current && current.revision !== baseRevision) {
    throw new LayoutConflictError();
  }
  const next: HomeLayout = {
    version: 1,
    revision: Math.max(current?.revision ?? 0, baseRevision) + 1,
    updatedAt: new Date().toISOString(),
    sections,
  };
  try {
    await settingsService.upsert({ key: HOME_LAYOUT_DRAFT_KEY, value: next as any });
  } catch (err: any) {
    // The server enforces the revision atomically: a stale writer gets 409.
    if (err?.response?.status === 409) throw new LayoutConflictError();
    throw err;
  }
  return next;
}

/** Writes the live layout, then asks the storefront to drop its cached "/". */
export async function publishLayout(
  sections: HomeSectionInstance[],
  baseRevision: number,
): Promise<{ draft: HomeLayout; published: HomeLayout; cacheRefreshed: boolean }> {
  const draft = await saveDraft(sections, baseRevision, { force: true });
  const published: HomeLayout = { ...draft, publishedAt: new Date().toISOString() };
  await settingsService.upsert({ key: HOME_LAYOUT_KEY, value: published as any });

  let cacheRefreshed = false;
  try {
    const res = await fetch("/api/homepage-layout/revalidate", {
      method: "POST",
      credentials: "same-origin",
      headers: { "X-CSRF-Token": await getCsrfToken(siteConfig.publicBaseUrl) },
    });
    cacheRefreshed = res.ok;
  } catch {
    cacheRefreshed = false;
  }
  return { draft, published, cacheRefreshed };
}

// A cheap authenticated call so an expiring admin token is refreshed by the
// axios interceptor BEFORE the preview iframe (which reads the cookie) reloads.
export async function touchSession() {
  await clientApi.get(endpoints.settings.getByKey(HOME_LAYOUT_DRAFT_KEY)).catch(() => undefined);
}
