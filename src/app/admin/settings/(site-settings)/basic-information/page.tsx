import AdminPageHeader from "../../../_components/common/AdminPageHeader";
import BasicInformationComp from "./_components/BasicInformationComp";

const BasicInformationPage = () => {
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Basic Information" description="Store name, contact details and other basics used across the site." />
      <BasicInformationComp />
    </div>
  );
};

export default BasicInformationPage;
