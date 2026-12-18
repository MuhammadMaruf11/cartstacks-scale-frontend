"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ADMIN_SIDEBAR_DATA } from "../constant/adminSidebarData";

type Crumb = { label: string; href?: string };

function humanize(seg: string) {
  return seg.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

// Labels come from the sidebar data so titles match the menu; a segment that
// is not in the menu (an id, a slug) is not linked and is shown as-is.
export function buildAdminCrumbs(pathname: string): Crumb[] {
  const crumbs: Crumb[] = [{ label: "Admin", href: "/admin/dashboard" }];
  let best: { group?: string; groupPath?: string; label: string; path: string } | null = null;
  for (const item of ADMIN_SIDEBAR_DATA) {
    const cands = [
      { label: item.name, path: item.path, group: undefined as string | undefined },
      ...(item.children ?? []).map((c) => ({ label: c.name, path: c.path, group: item.name })),
    ];
    for (const c of cands) {
      if (
        (pathname === c.path || pathname.startsWith(`${c.path}/`)) &&
        (!best || c.path.length > best.path.length)
      ) {
        best = { ...c, groupPath: item.path };
      }
    }
  }
  if (best) {
    if (best.group && best.group !== best.label) crumbs.push({ label: best.group });
    const rest = pathname.slice(best.path.length).split("/").filter(Boolean);
    crumbs.push({ label: best.label, href: rest.length ? best.path : undefined });
    // A trailing id/slug is shown as a generic detail crumb, not guessed.
    if (rest.length) crumbs.push({ label: rest.length === 1 && rest[0] === "create" ? "Create" : "Details" });
  } else {
    const segs = pathname.split("/").filter(Boolean).slice(1);
    segs.forEach((s) => crumbs.push({ label: humanize(s), href: undefined }));
  }
  return crumbs;
}

export default function AdminBreadcrumb() {
  const pathname = usePathname() ?? "";
  const crumbs = buildAdminCrumbs(pathname);
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1.5 text-sm">
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          return (
            <li key={`${c.label}-${i}`} className={`flex items-center gap-1.5 ${last ? "min-w-0" : "hidden sm:flex"}`}>
              {c.href && !last ? (
                <Link href={c.href} className="text-text-muted hover:text-primary">
                  {c.label}
                </Link>
              ) : (
                <span
                  aria-current={last ? "page" : undefined}
                  className={`truncate ${last ? "font-semibold text-primary" : "text-text-muted"}`}
                >
                  {c.label}
                </span>
              )}
              {!last && <span className="text-text-muted">/</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
