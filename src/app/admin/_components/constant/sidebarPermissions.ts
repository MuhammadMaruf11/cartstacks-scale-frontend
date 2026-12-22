// ADMIN SIDEBAR PERMISSION-AWARENESS (RBAC correction pass, item 4) —
// filters top-level and child entries through the existing permission check.
//
// Rules (spec-mandated):
//   - no `permission` field on an item -> always visible (unchanged
//     behavior)
//   - `permission` field present -> hidden unless hasPermission() is true
//   - a parent that HAS children, where every child got filtered out,
//     is itself hidden (a submenu with nothing left in it isn't useful)
//   - never checks a hardcoded role name — always goes through the
//     supplied hasPermission() callback (backed by usePermissions(), which
//     resolves against whatever roles/permissions exist right now)

import type { ReactNode } from "react";

export interface SidebarItem {
  name: string;
  path: string;
  icon?: ReactNode;
  permission?: string;
  moduleId?: string;
  /** Optional route prefix that also counts as "inside this group" (e.g. detail pages). */
  activeBase?: string;
  children?: SidebarChildItem[];
}

export interface SidebarChildItem {
  name: string;
  path: string;
  superAdminOnly?: boolean;
  permission?: string;
  moduleId?: string;
  /** 11EK: visible when ANY of these keys is held (an OR rule; `permission` stays the single-key rule). */
  anyPermission?: string[];
}

export function filterSidebarByModuleState(
  items: SidebarItem[],
  modules?: Record<string, { enabled: boolean; visible: boolean }>,
): SidebarItem[] {
  const states = modules ?? {};
  const isVisible = (entry: { moduleId?: string }) => {
    if (!entry.moduleId) return true;
    const module = states[entry.moduleId];
    // Unknown ids preserve existing navigation instead of hiding unrelated routes.
    return !module || (module.enabled && module.visible);
  };
  return items.flatMap((item) => {
    if (!isVisible(item)) return [];
    if (!item.children) return [item];
    const children = item.children.filter(isVisible);
    return children.length ? [{ ...item, children }] : [];
  });
}

/** Single place that decides whether one menu entry is visible. No rule at all = always visible. */
export function isSidebarEntryVisible(
  entry: { permission?: string; anyPermission?: string[] },
  hasPermission: (key: string) => boolean,
): boolean {
  if (entry.permission && !hasPermission(entry.permission)) return false;
  if (entry.anyPermission && entry.anyPermission.length > 0 && !entry.anyPermission.some((k) => hasPermission(k))) return false;
  return true;
}

export function filterSidebarByPermission<T extends SidebarItem>(
  items: T[],
  hasPermission: (key: string) => boolean,
): T[] {
  const result: T[] = [];

  for (const item of items) {
    if (!isSidebarEntryVisible(item, hasPermission)) {
      continue;
    }

    const hadChildren = !!item.children && item.children.length > 0;
    if (hadChildren) {
      const visibleChildren = item.children!.filter((child) =>
        isSidebarEntryVisible(child, hasPermission),
      );
      if (visibleChildren.length === 0) {
        // All children filtered out -> hide the parent too, even though
        // the parent item itself passed its own permission check above.
        continue;
      }
      result.push({ ...item, children: visibleChildren });
      continue;
    }

    result.push(item);
  }

  return result;
}
