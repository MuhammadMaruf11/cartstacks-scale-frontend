import QueriesComp from "./_components";

import { faqMetadata } from "@/lib/contentSeo";

export const generateMetadata = faqMetadata;

export default function QueriesPage() {
  return (
    <div className="pt-32 min-h-[calc(100vh-332.5px)]">
      <QueriesComp />
    </div>
  );
}
