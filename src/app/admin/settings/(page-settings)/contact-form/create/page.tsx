import AdminPageHeader from "../../../../_components/common/AdminPageHeader";
import ContactForm from "../_components/ContactForm";

export default function CreateContactFormFieldPage() {
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Create Contact Form Subject" description="Fill in the details and save." backHref="/admin/settings/contact-form" backLabel="Back to contact form" />
            <ContactForm isEditMode={false} />
    </div>
  );
}
