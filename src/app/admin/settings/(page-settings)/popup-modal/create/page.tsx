import AdminPageHeader from "../../../../_components/common/AdminPageHeader";
import PopupModalForm from "../_components/PopupModalForm";

export default function CreatePopupModalPage() {
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Create Popup" description="Fill in the details and save." backHref="/admin/settings/popup-modal" backLabel="Back to popups" />
            <PopupModalForm isEditMode={false} />
    </div>
  );
}
