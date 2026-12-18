import AdminPageHeader from "../../../_components/common/AdminPageHeader";
import SeoSetupComp from "./_components/SeoSetupComp";

export default async function SeoSetupPage() {
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Global SEO" description="Default search-engine metadata for the whole site." />
      <SeoSetupComp />
    </div>
  );
}
