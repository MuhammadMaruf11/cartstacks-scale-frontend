import PrivacyComp from "./_components";

import { policyMetadata } from "@/lib/contentSeo";

export const generateMetadata = () => policyMetadata("privacy");

export default async function PrivacyPage() {
  return (
    <main>
      <PrivacyComp />
    </main>
  );
}
