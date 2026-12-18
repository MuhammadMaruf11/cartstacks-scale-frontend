import AdminPageHeader from "../../../_components/common/AdminPageHeader";
import EcommerceTrackingComp from "./_components/EcommerceTrackingComp";

export default async function EcommerceTrackingPage() {
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Ecommerce Tracking" description="Analytics and advertising pixel IDs for the storefront." />
      <EcommerceTrackingComp />
    </div>
  );
}
