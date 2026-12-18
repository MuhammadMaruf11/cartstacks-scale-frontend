"use client";

import { Button, Spin } from "antd";
import HomepageBuilder from "./_components/HomepageBuilder";
import { useAdminSession } from "@/hooks/useAdminSession";
import { canManageHomepageLayout } from "@/lib/homepageLayoutAccess";

export default function HomepageBuilderAccess() {
  const session = useAdminSession();

  if (session.isPending) {
    return <div className="flex h-[60vh] items-center justify-center"><Spin size="large" description="Checking admin access…" /></div>;
  }
  if (!session.isLoggedIn && session.isError) {
    return (
      <AccessNotice>
        <p>Could not verify the admin session.</p>
        <Button className="mt-3" onClick={() => void session.refetch()}>Retry session check</Button>
      </AccessNotice>
    );
  }
  if (!session.isLoggedIn) return <AccessNotice>An administrator session is required to open Homepage Builder.</AccessNotice>;
  if (!canManageHomepageLayout(session.user?.role)) {
    return <AccessNotice>This account does not have permission to manage the Homepage layout.</AccessNotice>;
  }

  return <HomepageBuilder />;
}

function AccessNotice({ children }: { children: React.ReactNode }) {
  return <div role="alert" className="mx-auto max-w-xl px-6 py-16 text-center text-sm text-text-secondary">{children}</div>;
}
