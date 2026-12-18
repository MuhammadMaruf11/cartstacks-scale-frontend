import AdminPageHeader from "../../../../_components/common/AdminPageHeader";
import ContactAddressForm from "../_components/ContactAddressForm";

export default function CreateContactAddressPage() {
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Create Contact Address" description="Fill in the details and save." backHref="/admin/settings/contact-address" backLabel="Back to contact addresses" />
            <ContactAddressForm isEditMode={false} />
    </div>
  );
}
