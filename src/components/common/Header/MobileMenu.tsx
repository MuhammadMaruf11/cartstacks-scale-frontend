/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { Drawer, Collapse, Select } from "antd";
import { MenuOutlined, CloseOutlined, DownOutlined } from "@ant-design/icons";
import { useState } from "react";
import Link from "next/link";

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
        className="py-2 text-sm text-black! hover:underline"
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
          label: <span className="font-normal text-black">{node.name}</span>,
          children: (
            <div className="flex flex-col pl-3">
              <Link
                href={`/categories/${node.slug}`}
                className="py-2 text-sm text-black! underline"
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

  return (
    <>
      <button className="lg:hidden text-2xl" onClick={() => setOpen(true)}>
        <MenuOutlined />
      </button>

      <Drawer
        title={
          <div className="flex justify-between items-center w-full font-bold">
            Menu
            <CloseOutlined onClick={() => setOpen(false)} />
          </div>
        }
        placement="left"
        closable={false}
        onClose={() => setOpen(false)}
        open={open}
        size={300}
        className="mobile-drawer"
      >
        {/* Categories of ANY depth: every node with children expands to reveal them. */}
        <div className="flex flex-col">
          {menuItems.map((menu) => (
            <MobileCategoryNode key={menu.slug} node={menu} onNavigate={() => setOpen(false)} />
          ))}
        </div>

        {lang && setLang && (
        <div className="flex items-center justify-between text-black! py-2 border-b border-[#f0f0f0]">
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
