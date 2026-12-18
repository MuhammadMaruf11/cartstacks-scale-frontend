import AdminPageHeader from "../../../_components/common/AdminPageHeader";
import CustomScriptComp from "./_components/CustomScriptComp";

export default async function CustomScriptPage() {
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Custom Script" description="Custom scripts added to the storefront." />
      <CustomScriptComp />
    </div>
  );
}
