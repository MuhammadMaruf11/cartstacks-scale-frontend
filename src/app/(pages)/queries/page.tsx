import QueriesComp from "./_components";

import { faqMetadata } from "@/lib/contentSeo";

export const generateMetadata = faqMetadata;

export default function QueriesPage() {
  return (
    <main className="min-h-[50vh] flex-1 pt-32">
      <QueriesComp />
    </main>
  );
}
