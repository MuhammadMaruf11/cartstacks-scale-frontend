import ContactComp from "./_components";

import { contactMetadata } from "@/lib/contentSeo";

export const generateMetadata = contactMetadata;

export default function ContactPage() {
  return (
    <div className="pt-32 pb-8">
      <ContactComp />
    </div>
  );
}
