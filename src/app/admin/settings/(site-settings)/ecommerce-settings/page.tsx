import Link from "next/link";
import AdminPageHeader from "../../../_components/common/AdminPageHeader";

// Placeholder route: it has no settings of its own. The two real
// e-commerce settings pages are linked so the route is not a dead end.
const EcommerceSettingsPage = () => {
  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Ecommerce Settings"
        description="There are no settings on this page. Related settings live in these pages."
      />
      <div className="admin-card flex flex-wrap gap-3">
        <Link href="/admin/settings/ecommerce-tracking" className="admin-btn admin-btn-secondary">
          Ecommerce Tracking
        </Link>
        <Link href="/admin/settings/duplicate-order-block" className="admin-btn admin-btn-secondary">
          Duplicate Order Block
        </Link>
        <Link href="/admin/settings/delivery-charge" className="admin-btn admin-btn-secondary">
          Delivery Charge
        </Link>
      </div>
    </div>
  );
};

export default EcommerceSettingsPage;
