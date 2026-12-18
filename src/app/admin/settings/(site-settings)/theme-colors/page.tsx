import AdminPageHeader from "../../../_components/common/AdminPageHeader";
import ThemeColorsComp from "./_components/ThemeColorsComp";

export default async function ThemeColorsPage() {
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Theme Colors" description="Brand colors applied to the storefront." />
      <ThemeColorsComp />
    </div>
  );
}
