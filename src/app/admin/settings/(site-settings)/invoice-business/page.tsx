import AdminPageHeader from "../../../_components/common/AdminPageHeader";
import InvoiceBusinessComp from "./_components/InvoiceBusinessComp";

const InvoiceBusinessPage = () => {
  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Invoice Business Identity"
        description="The name, logo, address, contact details and registration numbers printed on every invoice (PDF, preview and print)."
      />
      <InvoiceBusinessComp />
    </div>
  );
};

export default InvoiceBusinessPage;
