import AdminPageHeader from "../../../_components/common/AdminPageHeader";
import ThemeColorsComp from "./_components/ThemeColorsComp";

export default async function ThemeColorsPage() {
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Storefront Theme" description="Customize the storefront brand, backgrounds, text and status colors." />
      <ThemeColorsComp />
    </div>
  );
}
