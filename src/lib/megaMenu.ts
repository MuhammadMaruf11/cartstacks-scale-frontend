// Mega menu data helpers (pure, no React) — header + mobile drawer share these so
// desktop, tablet and mobile always show the same categories and destinations.
//
// Data sources (both already exist, nothing new on the backend):
//   * GET /v1/categories/menu  -> { name, slug, children }   (the hierarchy the header always used)
//   * GET /v1/categories/tree  -> { id, name, slug, image, children, ... }  (carries the uploaded image)
// The menu decides WHAT is shown; the tree only contributes the image, matched by slug.
import type { MenuItem } from "@/types";

export interface MegaNode {
  name: string;
  slug: string;
  /** Uploaded category image URL, or null when the category has none. */
  image: string | null;
  children: MegaNode[];
}

interface TreeLike {
  slug?: unknown;
  image?: unknown;
  isActive?: unknown;
  name?: unknown;
  children?: unknown;
}

const cleanImage = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value.trim() : null;

/** Same envelope handling the header already does: `{ data: [...] }` or a bare array. */
export function unwrapList<T>(raw: unknown): T[] {
  const body = raw as { data?: unknown } | T[] | undefined | null;
  if (Array.isArray(body)) return body;
  const inner = body?.data;
  if (Array.isArray(inner)) return inner as T[];
  const nested = (inner as { data?: unknown } | undefined)?.data;
  return Array.isArray(nested) ? (nested as T[]) : [];
}

function collectImages(nodes: unknown, out: Map<string, string>) {
  if (!Array.isArray(nodes)) return out;
  for (const raw of nodes as TreeLike[]) {
    if (!raw || typeof raw !== "object") continue;
    const image = cleanImage(raw.image);
    if (typeof raw.slug === "string" && image && !out.has(raw.slug)) out.set(raw.slug, image);
    collectImages(raw.children, out);
  }
  return out;
}

function fromMenu(nodes: MenuItem[], images: Map<string, string>): MegaNode[] {
  return nodes
    .filter((n) => n && typeof n.slug === "string" && typeof n.name === "string")
    .map((n) => ({
      name: n.name,
      slug: n.slug,
      image: images.get(n.slug) ?? null,
      children: fromMenu(n.children ?? [], images),
    }));
}

function fromTree(nodes: unknown): MegaNode[] {
  if (!Array.isArray(nodes)) return [];
  return (nodes as TreeLike[])
    .filter((n) => n && typeof n.slug === "string" && typeof n.name === "string" && n.isActive !== false)
    .map((n) => ({
      name: n.name as string,
      slug: n.slug as string,
      image: cleanImage(n.image),
      children: fromTree(n.children),
    }));
}

/**
 * Menu hierarchy + tree images. If the menu endpoint returns nothing but the tree
 * does, the (active) tree is used so the navigation never silently empties out.
 * Any depth is preserved; nothing here knows how deep the hierarchy is.
 */
export function buildMegaTree(menu: MenuItem[], tree: unknown): MegaNode[] {
  if (menu.length > 0) return fromMenu(menu, collectImages(tree, new Map()));
  return fromTree(tree);
}

export interface FlatRow {
  name: string;
  slug: string;
  depth: number;
  hasChildren: boolean;
}

/**
 * Depth-first rows for the descendants of one category, capped at `limit` so a
 * category with hundreds of children cannot blow up the panel. `truncated` tells
 * the UI to offer a "View all" link to the category's own page.
 */
export function flattenDescendants(
  nodes: MegaNode[],
  limit: number,
): { rows: FlatRow[]; truncated: boolean } {
  const rows: FlatRow[] = [];
  let truncated = false;
  const walk = (list: MegaNode[], depth: number) => {
    for (const n of list) {
      if (rows.length >= limit) {
        truncated = true;
        return;
      }
      rows.push({ name: n.name, slug: n.slug, depth, hasChildren: n.children.length > 0 });
      walk(n.children, depth + 1);
      if (truncated) return;
    }
  };
  walk(nodes, 0);
  return { rows, truncated };
}

export const categoryHref = (slug: string) => `/categories/${slug}`;

/** True when `pathname` is this category's page. */
export const isCategoryActive = (pathname: string | null | undefined, slug: string) =>
  pathname === categoryHref(slug);

/** True when this node or any descendant is the current page (to open the right branch). */
export function containsActive(node: MegaNode, pathname: string | null | undefined): boolean {
  if (isCategoryActive(pathname, node.slug)) return true;
  return node.children.some((c) => containsActive(c, pathname));
}
