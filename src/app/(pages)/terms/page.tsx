import TermsComp from "./_components";

import { policyMetadata } from "@/lib/contentSeo";

export const generateMetadata = () => policyMetadata("terms");

export default async function TermsPage() {
  return (
    <main>
      <TermsComp />
    </main>
  );
}
