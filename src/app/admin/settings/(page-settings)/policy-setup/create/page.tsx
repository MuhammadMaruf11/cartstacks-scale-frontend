import AdminPageHeader from "../../../../_components/common/AdminPageHeader";
import PolicyForm from "../_components/PolicyForm";

export default function CreatePolicyPage() {
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Create Policy" description="Fill in the details and save." backHref="/admin/settings/policy-setup" backLabel="Back to policies" />
            <PolicyForm isEditing={false} />
    </div>
  );
}
