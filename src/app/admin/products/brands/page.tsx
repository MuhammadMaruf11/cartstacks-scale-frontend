import BrandTable from "../_components/BrandComp/BrandTable";

// PRODUCT & CATALOG PHASE, section C3 / SHOP ECOSYSTEM — Brand admin list.
export default function BrandsPage() {
  return (
    <div>
      <div className="admin-page-header">

        <div className="min-w-0 flex-1">
<h1 className="admin-page-title">Brands</h1>
        <p className="admin-page-desc">
          A brand can be carried by several shops. Open a brand to manage its shops and see its products.
        </p>
</div>
      </div>
      <BrandTable />
    </div>
  );
}
