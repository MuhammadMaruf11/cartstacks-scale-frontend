import AdminPageHeader from "../../../../_components/common/AdminPageHeader";
import CategoryBannerForm from "../_components/CategoryBannerForm";

export default function CreateCategoryBannerPage() {
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Create Category Banner" description="Fill in the details and save." backHref="/admin/settings/category-banner" backLabel="Back to category banners" />
            <CategoryBannerForm isEditMode={false} />
    </div>
  );
}
