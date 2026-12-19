"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { MdCategory, MdKeyboardArrowDown } from "react-icons/md";
import {
  categoryHref,
  flattenDescendants,
  isCategoryActive,
  type MegaNode,
} from "@/lib/megaMenu";
import CategoryImage from "./CategoryImage";

// Rows shown under each top-level category before the "View all" link takes over.
const MAX_ROWS_PER_CATEGORY = 8;
const HOVER_CLOSE_DELAY_MS = 180;

function MegaCategoryCard({ node, onNavigate }: { node: MegaNode; onNavigate: () => void }) {
  const { rows, truncated } = useMemo(
    () => flattenDescendants(node.children, MAX_ROWS_PER_CATEGORY),
    [node.children],
  );
  const pathname = usePathname();
  const active = isCategoryActive(pathname, node.slug);

  return (
    <li className="group/cat mb-7 break-inside-avoid">
      <Link
        href={categoryHref(node.slug)}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className="inline-block border-b border-border-subtle pb-1 text-[15px] font-bold leading-snug transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        {node.name}
      </Link>

      {node.image && (
        // Decorative duplicate of the heading link: kept out of the tab order.
        <Link
          href={categoryHref(node.slug)}
          onClick={onNavigate}
          tabIndex={-1}
          aria-hidden="true"
          className="mt-3 block"
        >
          <CategoryImage
            src={node.image}
            sizes="(min-width: 1280px) 220px, 200px"
            className="aspect-[4/3] rounded-lg"
          />
        </Link>
      )}

      {rows.length > 0 && (
        <ul className="mt-3 space-y-0.5">
          {rows.map((row, i) => {
            const rowActive = isCategoryActive(pathname, row.slug);
            return (
              <li key={`${row.slug}-${i}`} style={{ paddingInlineStart: `${row.depth * 0.75}rem` }}>
                <Link
                  href={categoryHref(row.slug)}
                  onClick={onNavigate}
                  aria-current={rowActive ? "page" : undefined}
                  className={`block rounded py-1 text-sm leading-snug transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary ${
                    row.depth === 0 && row.hasChildren ? "font-semibold" : row.depth === 0 ? "font-medium opacity-85" : "text-[13px] opacity-70 hover:opacity-100"
                  }`}
                >
                  {row.name}
                </Link>
              </li>
            );
          })}
          {truncated && (
            <li>
              <Link
                href={categoryHref(node.slug)}
                onClick={onNavigate}
                className="block rounded py-1 text-sm font-semibold text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
              >
                View all {node.name}
              </Link>
            </li>
          )}
        </ul>
      )}
    </li>
  );
}

function MegaSkeleton() {
  return (
    <ul aria-hidden="true" className="grid grid-cols-4 gap-x-8 gap-y-7 xl:grid-cols-5">
      {Array.from({ length: 5 }).map((_, i) => (
        <li key={i} className="animate-pulse">
          <div className="h-4 w-2/3 rounded bg-surface-muted" />
          <div className="mt-3 aspect-[4/3] rounded-lg bg-surface-muted" />
        </li>
      ))}
    </ul>
  );
}

export default function CategoryMegaMenu({
  categories,
  loading,
  triggerClassName,
}: {
  categories: MegaNode[];
  loading: boolean;
  /** Same look as the sibling nav links (Header's navLink). */
  triggerClassName: string;
}) {
  const pathname = usePathname();
  const panelId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pinned = useRef(false);

  // Open state is tied to the route it was opened on, so navigating (link click,
  // back/forward) closes it without an effect.
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const open = openedAt !== null && openedAt === pathname;

  const clearTimer = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  };
  const show = () => {
    clearTimer();
    setOpenedAt(pathname);
  };
  const hide = useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
    pinned.current = false;
    setOpenedAt(null);
  }, []);

  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    },
    [],
  );

  // Escape + outside press, only while open.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      hide();
      triggerRef.current?.focus();
    };
    const onPress = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) hide();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPress);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPress);
    };
  }, [open, hide]);

  if (!loading && categories.length === 0) return null;

  const categoriesActive = pathname === "/categories" || !!pathname?.startsWith("/categories/");

  return (
    <div
      ref={wrapRef}
      className="contents"
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse" && !loading) show();
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== "mouse" || pinned.current) return;
        clearTimer();
        closeTimer.current = setTimeout(hide, HOVER_CLOSE_DELAY_MS);
      }}
      onBlur={(e) => {
        // Focus moved to another control outside the menu (Tab / Shift+Tab): close.
        // relatedTarget is null when the user just clicked empty space inside the
        // panel, which must NOT close it; outside clicks are handled by pointerdown.
        const next = e.relatedTarget as Node | null;
        if (open && next && !wrapRef.current?.contains(next)) hide();
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-busy={loading || undefined}
        onClick={() => {
          if (open && !pinned.current) {
            pinned.current = true; // opened by hover: a click keeps it open
          } else if (open) {
            hide();
          } else {
            pinned.current = true;
            show();
          }
        }}
        data-active={categoriesActive}
        className={`${triggerClassName} cursor-pointer aria-expanded:border-primary aria-expanded:text-primary data-[active=true]:text-primary`}
      >
        <MdCategory aria-hidden="true" className="text-base" />
        Categories
        <MdKeyboardArrowDown
          aria-hidden="true"
          className={`-ml-1 text-lg transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          id={panelId}
          role="region"
          aria-label="Shop by category"
          className="mega-menu-panel absolute inset-x-0 top-full z-10 whitespace-normal border-t border-border-subtle shadow-lg"
          style={{ background: "var(--store-nav-background, var(--color-background))" }}
        >
          <div className="mx-auto max-h-[calc(100dvh-9rem)] max-w-7xl overflow-y-auto overscroll-contain px-6 pb-3 pt-7">
            {loading ? (
              <MegaSkeleton />
            ) : (
              // CSS columns balance cards of different heights (with / without image,
              // few / many children) so there are no ragged gaps.
              <ul className="columns-4 gap-x-8 xl:columns-5">
                {categories.map((node) => (
                  <MegaCategoryCard key={node.slug} node={node} onNavigate={hide} />
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
