import ShopTable from "../_components/ShopComp/ShopTable";

// PRODUCT & CATALOG PHASE, section C3 / SHOP ECOSYSTEM — Shop admin list.
// "Store" in the data model/API/permission keys == Shop/Branch/Business
// Outlet (never a warehouse/inventory location); the UI says "Shop".
export default function StoresPage() {
  return (
    <div>
      <div className="admin-page-header">

        <div className="min-w-0 flex-1">
<h1 className="admin-page-title">Shops</h1>
        <p className="admin-page-desc">
          Each shop is its own storefront with its own products, categories and brands.
        </p>
</div>
      </div>
      <ShopTable />
    </div>
  );
}
