// UNLIMITED CATEGORY TREE (Prompt 3.3) — shared helpers. A category is ONE
// entity with a nullable `parentId`; everything here walks the tree
// recursively, so no function knows (or limits) how deep it is.

export interface CategoryNode {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  isActive: boolean;
  image?: string | null;
  sortOrder?: number;
  /** products assigned directly to this node (admin tree) */
  productCount?: number;
  /** products of this node + all descendants (admin tree) */
  totalProducts?: number;
  /** number of categories below this node, any depth (admin tree) */
  descendantCount?: number;
  children: CategoryNode[];
}

/** Unwraps the API envelope(s) into a node array. */
export function asTree(raw: unknown): CategoryNode[] {
  const body = raw as { data?: unknown } | CategoryNode[] | undefined;
  const v = Array.isArray(body) ? body : (body?.data as unknown);
  if (Array.isArray(v)) return v as CategoryNode[];
  const inner = (v as { data?: unknown } | undefined)?.data;
  return Array.isArray(inner) ? (inner as CategoryNode[]) : [];
}

export function flatten(nodes: CategoryNode[], out: CategoryNode[] = []): CategoryNode[] {
  for (const n of nodes) {
    out.push(n);
    flatten(n.children ?? [], out);
  }
  return out;
}

export function findNode(nodes: CategoryNode[], id: string): CategoryNode | undefined {
  for (const n of nodes) {
    if (n.id === id) return n;
    const hit = findNode(n.children ?? [], id);
    if (hit) return hit;
  }
  return undefined;
}

/** The node's id plus the ids of ALL of its descendants. */
export function subtreeIds(node: CategoryNode | undefined): Set<string> {
  const out = new Set<string>();
  if (!node) return out;
  flatten([node]).forEach((n) => out.add(n.id));
  return out;
}

/** root → … → node (names), or [] when unknown. */
export function pathNames(nodes: CategoryNode[], id: string, trail: string[] = []): string[] {
  for (const n of nodes) {
    const next = [...trail, n.name];
    if (n.id === id) return next;
    const hit = pathNames(n.children ?? [], id, next);
    if (hit.length) return hit;
  }
  return [];
}

export interface TreeSelectNode {
  value: string;
  title: string;
  disabled?: boolean;
  children: TreeSelectNode[];
}

/**
 * antd TreeSelect data for any depth.
 *  - `excludeIds`  : nodes (and, via the caller, their subtrees) shown disabled
 *  - `visible`     : when given, only nodes in this set are shown at all
 *  - `selectable`  : when given, nodes outside it are shown but disabled
 */
export function toTreeSelectData(
  nodes: CategoryNode[],
  opts: {
    excludeIds?: Set<string>;
    visible?: Set<string>;
    selectable?: Set<string>;
  } = {},
): TreeSelectNode[] {
  const out: TreeSelectNode[] = [];
  for (const n of nodes) {
    if (opts.visible && !opts.visible.has(n.id)) continue;
    out.push({
      value: n.id,
      title: n.isActive ? n.name : `${n.name} (inactive)`,
      disabled:
        !!opts.excludeIds?.has(n.id) || (!!opts.selectable && !opts.selectable.has(n.id)),
      children: toTreeSelectData(n.children ?? [], opts),
    });
  }
  return out;
}
