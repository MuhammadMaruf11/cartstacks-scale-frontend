import type { ReactNode } from "react";
import AdminPageHeader from "../_components/common/AdminPageHeader";
import { AccountingNav } from "./_components/AccountingNav";

export default function AccountingLayout({ children }: { children: ReactNode }) {
  return (
    <main>
      <AdminPageHeader
        title="Accounting"
        description="Sales, collections, refunds and expenses from recorded orders, payments and expenses. Not a bank reconciliation."
      />
      <AccountingNav />
      <div className="mt-4">{children}</div>
    </main>
  );
}
