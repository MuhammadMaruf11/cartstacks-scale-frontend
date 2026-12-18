import AdminPageHeader from "../../../_components/common/AdminPageHeader";
import OrderNumberingComp from "./_components/OrderNumberingComp";
import ShopNumberingComp from "./_components/ShopNumberingComp";

export default function OrderNumberingPage() {
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Order Numbering" description="Set the number format for each shop, plus the global code for orders that belong to no single shop." />
      <ShopNumberingComp />
      <OrderNumberingComp />
    </div>
  );
}
