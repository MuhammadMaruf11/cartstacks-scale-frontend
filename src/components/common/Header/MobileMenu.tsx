"use client";
import { Drawer, Select } from "antd";
import { CloseOutlined, DownOutlined } from "@ant-design/icons";
import { useId, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MdCategory, MdKeyboardArrowDown } from "react-icons/md";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { categoryHref, containsActive, isCategoryActive, type MegaNode } from "@/lib/megaMenu";
import CategoryImage from "./CategoryImage";

interface MobileMenuProps {
  // Language props are optional: the Homepage header is English-only and
  // omits them, which hides the language selector below.
  lang?: "en" | "bn";
  setLang?: (lang: "en" | "bn") => void;
  enIcon?: React.ReactNode;
  bnIcon?: React.ReactNode;
  /** Same category hierarchy (with images) the desktop mega menu uses. */
  categories: MegaNode[];
  categoriesLoading?: boolean;
  logo?: string;
  storeName?: string;
  /** The storefront SearchBox, rendered at the top of the drawer. */
  searchSlot?: React.ReactNode;
}

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary";

// Height animation without measuring: grid rows 0fr -> 1fr. `inert` removes the
// collapsed content from the tab order and the accessibility tree.
function Collapsible({ id, open, children }: { id: string; open: boolean; children: React.ReactNode }) {
  return (
    <div
      id={id}
      inert={!open}
      className={`grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none ${
        open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
      }`}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <MdKeyboardArrowDown
      aria-hidden="true"
      className={`text-xl transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
    />
  );
}

function MobileCategoryRow({
  node,
  depth,
  open,
  onToggle,
  onNavigate,
}: {
  node: MegaNode;
  depth: number;
  open: boolean;
  onToggle: () => void;
  onNavigate: () => void;
}) {
  const pathname = usePathname();
  const panelId = useId();
  const expandable = node.children.length > 0 || !!node.image;
  // Children (and their image) mount the first time the row opens, so collapsed
  // branches cost nothing and images are not downloaded until someone looks.
  const [seen, setSeen] = useState(open);
  if (open && !seen) setSeen(true);
  const active = isCategoryActive(pathname, node.slug);

  return (
    <li>
      <div
        className={`flex items-stretch transition-colors ${open ? "bg-primary/10" : ""}`}
        style={{ paddingInlineStart: `${depth * 0.75}rem` }}
      >
        <Link
          href={categoryHref(node.slug)}
          onClick={onNavigate}
          aria-current={active ? "page" : undefined}
          className={`flex min-h-11 min-w-0 flex-1 items-center py-2 pl-4 pr-2 text-sm leading-snug ${focusRing} ${
            active
              ? "font-semibold text-primary"
              : open
                ? "font-semibold text-text-secondary"
                : "font-medium text-text-secondary hover:text-primary"
          }`}
        >
          <span className="min-w-0 break-words">{node.name}</span>
        </Link>
        {expandable && (
          // Separate control: tapping the chevron never navigates.
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            aria-controls={panelId}
            aria-label={`${open ? "Collapse" : "Expand"} ${node.name}`}
            className={`flex min-h-11 min-w-11 shrink-0 items-center justify-center text-text-muted hover:text-primary ${focusRing}`}
          >
            <Chevron open={open} />
          </button>
        )}
      </div>
      {expandable && (
        <Collapsible id={panelId} open={open}>
          {seen && (
            <div className="pb-1">
              {node.image && (
                <Link
                  href={categoryHref(node.slug)}
                  onClick={onNavigate}
                  tabIndex={-1}
                  aria-hidden="true"
                  className="group/cat my-2 mr-4 block"
                  style={{ marginInlineStart: `${1 + (depth + 1) * 0.75}rem` }}
                >
                  <CategoryImage
                    src={node.image}
                    sizes="(max-width: 400px) 90vw, 320px"
                    className="aspect-[16/10] rounded-lg"
                  />
                </Link>
              )}
              {node.children.length > 0 && (
                <MobileCategoryList
                  nodes={node.children}
                  depth={depth + 1}
                  onNavigate={onNavigate}
                />
              )}
            </div>
          )}
        </Collapsible>
      )}
    </li>
  );
}

// One list of siblings: opening a category closes its open sibling.
function MobileCategoryList({
  nodes,
  depth,
  onNavigate,
}: {
  nodes: MegaNode[];
  depth: number;
  onNavigate: () => void;
}) {
  const pathname = usePathname();
  const [openSlug, setOpenSlug] = useState<string | null>(
    () => nodes.find((n) => containsActive(n, pathname))?.slug ?? null,
  );
  return (
    <ul>
      {nodes.map((node) => (
        <MobileCategoryRow
          key={node.slug}
          node={node}
          depth={depth}
          open={openSlug === node.slug}
          onToggle={() => setOpenSlug((cur) => (cur === node.slug ? null : node.slug))}
          onNavigate={onNavigate}
        />
      ))}
    </ul>
  );
}

function CategorySkeleton() {
  return (
    <div aria-hidden="true" className="space-y-3 px-4 py-3">
      {[70, 55, 80, 60].map((w) => (
        <div key={w} className="h-4 animate-pulse rounded bg-surface-muted" style={{ width: `${w}%` }} />
      ))}
    </div>
  );
}

export default function MobileMenu({
  lang,
  setLang,
  enIcon,
  bnIcon,
  categories,
  categoriesLoading = false,
  logo,
  storeName = "Store",
  searchSlot,
}: MobileMenuProps) {
  const pathname = usePathname();
  // The drawer is tied to the route it was opened on, so any navigation closes it.
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const open = openedAt !== null && openedAt === pathname;
  const setOpen = (value: boolean) => setOpenedAt(value ? pathname : null);
  const [categoriesOpen, setCategoriesOpen] = useState(!!pathname?.startsWith("/categories"));
  const categoriesPanelId = useId();
  useBodyScrollLock(open);
  const close = () => setOpen(false);

  const showCategories = categoriesLoading || categories.length > 0;
  const rowClass = (active: boolean) =>
    `flex min-h-12 w-full items-center px-4 text-left text-sm font-medium transition-colors ${focusRing} ${
      active ? "bg-primary/10 text-primary" : "text-text-secondary hover:bg-surface-muted"
    }`;
  const link = (href: string, label: string) => {
    const active = pathname === href;
    return (
      <li key={href}>
        <Link
          href={href}
          onClick={close}
          aria-current={active ? "page" : undefined}
          className={rowClass(active)}
        >
          {label}
        </Link>
      </li>
    );
  };
  const categoriesActive = !!pathname?.startsWith("/categories");

  return (
    <>
      <button
        type="button"
        className="store-menu-toggle inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-text-secondary transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:hidden"
        onClick={() => setOpen(!open)}
        aria-label={open ? "Close store menu" : "Open store menu"}
        aria-expanded={open}
        aria-controls="storefront-mobile-menu"
      >
        <span className={`store-menu-toggle__icon${open ? " is-open" : ""}`} aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </button>

      <Drawer
        getContainer={() => document.querySelector<HTMLElement>("[data-storefront-theme]") ?? document.body}
        title={
          <div className="flex w-full items-center justify-between gap-3">
            <Link
              href="/"
              onClick={close}
              aria-label={storeName}
              className="flex min-w-0 items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {logo ? (
                <Image
                  src={logo}
                  alt={storeName}
                  width={160}
                  height={48}
                  className="h-9 w-auto max-w-40 object-contain"
                />
              ) : (
                <span className="truncate text-base font-semibold text-text-secondary">{storeName}</span>
              )}
            </Link>
            <button
              type="button"
              onClick={close}
              aria-label="Close store menu"
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <CloseOutlined aria-hidden="true" />
            </button>
          </div>
        }
        placement="left"
        closable={false}
        onClose={close}
        open={open}
        keyboard
        mask={{ closable: true }}
        size={360}
        styles={{ body: { padding: 0 }, header: { padding: "8px 16px" } }}
        className="mobile-drawer storefront-mobile-drawer"
      >
        {searchSlot && (
          <div
            className="px-4 pb-3 pt-3"
            onKeyDown={(e) => {
              if (e.key === "Enter") close();
            }}
            onClick={(e) => {
              if ((e.target as HTMLElement).closest('button[aria-label="Search"]')) close();
            }}
          >
            {searchSlot}
          </div>
        )}

        <nav id="storefront-mobile-menu" aria-label="Store navigation">
          <ul className="border-t border-border-subtle">
            {link("/", "Home")}
            {link("/products", "All products")}
            {showCategories && (
              <li>
                <button
                  type="button"
                  onClick={() => setCategoriesOpen((v) => !v)}
                  aria-expanded={categoriesOpen}
                  aria-controls={categoriesPanelId}
                  className={`${rowClass(categoriesActive && !categoriesOpen)} justify-between ${
                    categoriesOpen ? "bg-primary/10 font-semibold text-primary" : ""
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <MdCategory aria-hidden="true" className="text-base" />
                    Categories
                  </span>
                  <Chevron open={categoriesOpen} />
                </button>
                <Collapsible id={categoriesPanelId} open={categoriesOpen}>
                  {categoriesLoading && categories.length === 0 ? (
                    <CategorySkeleton />
                  ) : (
                    <div className="pb-1">
                      <ul>
                        <li>
                          <Link
                            href="/categories"
                            onClick={close}
                            aria-current={pathname === "/categories" ? "page" : undefined}
                            className={`flex min-h-11 items-center py-2 pl-4 pr-2 text-sm font-semibold text-primary ${focusRing}`}
                          >
                            All categories
                          </Link>
                        </li>
                      </ul>
                      <MobileCategoryList nodes={categories} depth={0} onNavigate={close} />
                    </div>
                  )}
                </Collapsible>
              </li>
            )}
            {link("/flash-sale", "Flash deals")}
            {link("/shops", "Shops")}
            {link("/campaign", "Campaign")}
            {link("/contact", "Customer care")}
          </ul>
        </nav>

        {lang && setLang && (
          <div className="flex items-center justify-between border-y border-border-subtle px-4 py-2 text-text-secondary">
            <Select
              className="w-full"
              value={lang}
              onChange={(value) => setLang(value)}
              variant="borderless"
              prefix={lang === "en" ? enIcon : bnIcon}
              suffixIcon={<DownOutlined />}
              options={[
                {
                  value: "en",
                  label: "English",
                },
                {
                  value: "bn",
                  label: "Bangla",
                },
              ]}
            />
          </div>
        )}
      </Drawer>
    </>
  );
}
