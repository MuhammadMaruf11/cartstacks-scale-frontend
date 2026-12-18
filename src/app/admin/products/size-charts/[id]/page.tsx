import AdminPageHeader from "../../../_components/common/AdminPageHeader";
import SizeChartFormComp from "../../_components/SizeChartsComp/SizeChartFormComp";

const EditSizeChartPage = async ({
  params,
}: {
  params: Promise<{ id: string }>;
}) => {
  const id = (await params).id;
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Edit Size Chart" description="Update the details and save your changes." backHref="/admin/products/size-charts" backLabel="Back to size charts" />
            <SizeChartFormComp id={id} />
    </div>
  );
};

export default EditSizeChartPage;
