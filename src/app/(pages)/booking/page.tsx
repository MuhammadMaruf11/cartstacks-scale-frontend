import BookingComp from "./_components";

import { policyMetadata } from "@/lib/contentSeo";

export const generateMetadata = () => policyMetadata("booking");

export default async function BookingPage() {
  return (
    <main>
      <BookingComp />
    </main>
  );
}
