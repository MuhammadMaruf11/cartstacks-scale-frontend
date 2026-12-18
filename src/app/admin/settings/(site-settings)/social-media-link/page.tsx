import AdminPageHeader from "../../../_components/common/AdminPageHeader";
import SocialMediaLinkComp from "./_components/SocialMediaLinkComp";

export default async function SocialMediaLinkPage() {
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Social Media Links" description="Social profiles linked from the storefront." />
      <SocialMediaLinkComp />
    </div>
  );
}
