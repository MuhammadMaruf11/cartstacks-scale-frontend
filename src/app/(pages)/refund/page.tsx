import RefundComp from "./_components";

import { policyMetadata } from "@/lib/contentSeo";

export const generateMetadata = () => policyMetadata("refund");

export default async function RefundPage() {
  return (
    <main>
      <RefundComp />
    </main>
  );
}
