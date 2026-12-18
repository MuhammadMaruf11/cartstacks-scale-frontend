import ShopForm from "../../_components/ShopComp/ShopForm";

export default function CreateShopPage() {
  return (
    <div>
      <div className="admin-page-header">

        <div className="min-w-0 flex-1">
<h1 className="admin-page-title">Add shop</h1>
        <p className="admin-page-desc">
          After creating the shop you can assign its products, categories and brands.
        </p>
</div>
      </div>
      <ShopForm />
    </div>
  );
}
