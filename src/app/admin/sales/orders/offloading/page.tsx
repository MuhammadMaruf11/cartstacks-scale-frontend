import AdminPageHeader from "../../../_components/common/AdminPageHeader";
import OrderOffloadingComp from "../../_components/OrderOffloading/OrderOffloadingComp";

export default function OrderOffloadingPage() {
  return (
    <div>
      <AdminPageHeader
        title="Order Offloading"
        description="Move finished orders out of the live database into verified packages stored on the server. Download them, and restore any order when needed."
      />
      <OrderOffloadingComp />
    </div>
  );
}
