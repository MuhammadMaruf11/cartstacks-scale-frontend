/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { Drawer, Collapse, Select } from "antd";
import { CloseOutlined, DownOutlined } from "@ant-design/icons";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";

interface MobileMenuProps {
  // Language props are optional: the Homepage header is English-only and
  // omits them, which hides the language selector below.
  lang?: "en" | "bn";
  setLang?: (lang: "en" | "bn") => void;
  enIcon?: React.ReactNode;
  bnIcon?: React.ReactNode;
  menuItems: any[];
}

function MobileCategoryNode({
  node,
  onNavigate,
  depth = 0,
}: {
  node: { name: string; slug: string; children?: any[] };
  onNavigate: () => void;
  depth?: number;
}) {
  const hasChildren = !!node.children?.length;
  if (!hasChildren) {
    return (
      <Link
        href={`/categories/${node.slug}`}
        className="min-h-11 rounded-md py-3 text-sm text-text-secondary transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        onClick={onNavigate}
      >
        {node.name}
      </Link>
    );
  }
  return (
    <Collapse
      bordered={false}
      expandIconPlacement="end"
      items={[
        {
          key: node.slug,
          label: <span className="font-medium text-text-secondary">{node.name}</span>,
          children: (
            <div className="flex flex-col pl-3">
              <Link
                href={`/categories/${node.slug}`}
                className="min-h-11 rounded-md py-3 text-sm font-medium text-primary underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                onClick={onNavigate}
              >
                All {node.name}
              </Link>
              {node.children!.map((child) => (
                <MobileCategoryNode
                  key={child.slug}
                  node={child}
                  onNavigate={onNavigate}
                  depth={depth + 1}
                />
              ))}
            </div>
          ),
        },
      ]}
    />
  );
}

export default function MobileMenu({
  lang,
  setLang,
  enIcon,
  bnIcon,
  menuItems,
}: MobileMenuProps) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();
  useBodyScrollLock(open);
  const primaryLinks = [
    { href: "/", label: "Home" },
    { href: "/products", label: "All products" },
    { href: "/flash-sale", label: "Flash deals" },
    { href: "/shops", label: "Shops" },
    { href: "/campaign", label: "Campaign" },
    { href: "/contact", label: "Customer care" },
  ];

  return (
    <>
      <button
        type="button"
        className="store-menu-toggle inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-text-secondary transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:hidden"
        onClick={() => setOpen((value) => !value)}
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
          <div className="flex w-full items-center justify-between">
            <span className="text-base font-semibold text-text-secondary">Store menu</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close store menu"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <CloseOutlined aria-hidden="true" />
            </button>
          </div>
        }
        placement="left"
        closable={false}
        onClose={() => setOpen(false)}
        open={open}
        keyboard
        mask={{ closable: true }}
        size={320}
        className="mobile-drawer storefront-mobile-drawer"
      >
        <nav id="storefront-mobile-menu" aria-label="Store navigation" className="px-4 py-3">
          <motion.ul
            className="grid grid-cols-2 gap-2"
            initial="hidden"
            animate={open ? "visible" : "hidden"}
            variants={{
              hidden: {},
              visible: { transition: { staggerChildren: reduceMotion ? 0 : 0.035 } },
            }}
          >
            {primaryLinks.map(({ href, label }) => {
              const active = pathname === href;
              return (
                <motion.li
                  key={href}
                  variants={{
                    hidden: { opacity: reduceMotion ? 1 : 0, y: reduceMotion ? 0 : 5 },
                    visible: { opacity: 1, y: 0 },
                  }}
                  transition={{ duration: reduceMotion ? 0 : 0.16 }}
                >
                  <Link
                    href={href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-11 items-center rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                      active
                        ? "bg-primary/10 text-primary"
                        : "text-text-secondary hover:bg-surface-muted"
                    }`}
                  >
                    {label}
                  </Link>
                </motion.li>
              );
            })}
          </motion.ul>
        </nav>

        <div className="border-t border-border-subtle px-4 pb-3 pt-4">
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">
            Browse categories
          </h2>
          <nav aria-label="Product categories" className="flex flex-col">
            {menuItems.map((menu) => (
              <MobileCategoryNode key={menu.slug} node={menu} onNavigate={() => setOpen(false)} />
            ))}
          </nav>
        </div>

        {lang && setLang && (
          <div className="flex items-center justify-between border-b border-border-subtle py-2 text-text-secondary">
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
