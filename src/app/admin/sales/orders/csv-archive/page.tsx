import AdminPageHeader from "../../../_components/common/AdminPageHeader";
import CsvArchiveComp from "../../_components/CsvArchive/CsvArchiveComp";

export default function CsvArchivePage() {
  return (
    <div>
      <AdminPageHeader
        title="Order CSV Archive"
        description="Create a CSV copy of historical orders (with items, payments, invoices and related records) and download it. Export only: nothing is deleted or changed."
      />
      <CsvArchiveComp />
    </div>
  );
}
