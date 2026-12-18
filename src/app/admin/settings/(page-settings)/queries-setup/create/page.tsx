import AdminPageHeader from "../../../../_components/common/AdminPageHeader";
import QueriesSetupForm from "../_components/QueriesSetupForm";

export default function CreateQueryPage() {
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Create FAQ" description="Fill in the details and save." backHref="/admin/settings/queries-setup" backLabel="Back to faq management" />
            <QueriesSetupForm isEditMode={false} />
    </div>
  );
}
