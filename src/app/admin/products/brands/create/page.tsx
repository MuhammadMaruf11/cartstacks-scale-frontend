import BrandForm from "../../_components/BrandComp/BrandForm";

export default function CreateBrandPage() {
  return (
    <div>
      <div className="admin-page-header">

        <div className="min-w-0 flex-1">
<h1 className="admin-page-title">Add brand</h1>
<p className="admin-page-desc">Create a brand. You can attach shops to it afterwards.</p>
</div>
      </div>
      <div className="admin-card">
        <BrandForm />
      </div>
    </div>
  );
}
