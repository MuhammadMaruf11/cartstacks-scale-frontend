import AdminPageHeader from "../../../_components/common/AdminPageHeader";
import CookiesAgreementComp from "./_components/CookiesAgreementComp";

export default async function CookiesAgreementPage() {
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Cookies Agreement" description="The cookie consent notice shown to storefront visitors." />
      <CookiesAgreementComp />
    </div>
  );
}
