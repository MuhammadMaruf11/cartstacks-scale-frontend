import AdminPageHeader from "../../../_components/common/AdminPageHeader";
import DuplicateOrderBlockComp from "./_components/DuplicateOrderBlockComp";

export default async function DuplicateOrderBlockPage() {
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Duplicate Order Block" description="Rules that stop repeat orders from the same phone number." />
      <DuplicateOrderBlockComp />
    </div>
  );
}
