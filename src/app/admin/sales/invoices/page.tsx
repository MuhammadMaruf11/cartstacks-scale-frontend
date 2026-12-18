import InvoicesComp from "../_components/InvoiceComp";

const InvoicesPage = () => {
  return (
    <main className="">
      <div className="admin-page-header">

        <div className="min-w-0 flex-1">
<h1 className="admin-page-title">All Invoices</h1>
<p className="admin-page-desc">Invoices issued for orders. Download a PDF from the row actions.</p>
</div>
      </div>
      <InvoicesComp />
    </main>
  );
};

export default InvoicesPage;
