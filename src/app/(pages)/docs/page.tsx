import { notFound } from "next/navigation";
import { isDocsPubliclyAccessible } from "@/config/app-env.server";
import DocsComp from "./_components";

export const metadata = {
  title: "Docs & Release Notes",
  // Keep this out of search results even when it's enabled for a demo —
  // it's meant for people who already have the link, not organic traffic.
  robots: { index: false, follow: false },
};

export default function DocsPage() {
  // APP_ENV=demo -> visible. Anything else (production, unset) -> hidden.
  // This check runs on the server only — see app-env.server.ts.
  if (!isDocsPubliclyAccessible()) {
    notFound();
  }

  return (
    <div className="pt-32 pb-8">
      <DocsComp />
    </div>
  );
}
