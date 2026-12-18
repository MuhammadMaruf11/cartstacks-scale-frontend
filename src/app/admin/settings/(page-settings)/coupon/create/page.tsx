import AdminPageHeader from "../../../../_components/common/AdminPageHeader";
import CouponForm from "../_components/CouponForm";

export default function CreateCouponPage() {
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Create Coupon" description="Fill in the details and save." backHref="/admin/settings/coupon" backLabel="Back to coupons" />
            <CouponForm isEditMode={false} />
    </div>
  );
}