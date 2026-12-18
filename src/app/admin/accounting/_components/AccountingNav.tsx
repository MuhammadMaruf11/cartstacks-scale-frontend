"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin/accounting", label: "Overview" },
  { href: "/admin/accounting/sales", label: "Sales" },
  { href: "/admin/accounting/collections", label: "Collections" },
  { href: "/admin/accounting/transactions", label: "Transactions" },
  { href: "/admin/accounting/expenses", label: "Expenses" },
  { href: "/admin/accounting/cash-bank", label: "Cash & bank" },
];

export function AccountingNav() {
  const pathname = usePathname() ?? "";
  return (
    <nav aria-label="Accounting sections" className="flex gap-1 overflow-x-auto border-b border-border">
      {TABS.map((t) => {
        const active = t.href === "/admin/accounting" ? pathname === t.href : pathname.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`whitespace-nowrap px-3 py-2 text-sm font-medium ${active ? "border-b-2 border-primary text-primary" : "text-text-secondary/80 hover:text-primary"}`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
