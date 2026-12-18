import AdminPageHeader from "../../../../_components/common/AdminPageHeader";
import BannerForm from "../_components/BannerForm";

export default function CreateBannerPage() {
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Create Banner" description="Fill in the details and save." backHref="/admin/settings/banner" backLabel="Back to banners" />
            <BannerForm isEditMode={false} />
    </div>
  );
}
