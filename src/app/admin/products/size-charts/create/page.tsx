import AdminPageHeader from "../../../_components/common/AdminPageHeader";
import SizeChartFormComp from "../../_components/SizeChartsComp/SizeChartFormComp";

const CreateSizeChartPage = () => {
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Create Size Chart" description="Fill in the details and save." backHref="/admin/products/size-charts" backLabel="Back to size charts" />
            <SizeChartFormComp />
    </div>
  );
};

export default CreateSizeChartPage;
