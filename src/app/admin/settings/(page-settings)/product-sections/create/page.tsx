import AdminPageHeader from "../../../../_components/common/AdminPageHeader";
import ProductSectionsForm from "../_components/ProductSectionsForm";

export default function CreateProductSectionPage() {
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Create Product Section" description="Fill in the details and save." backHref="/admin/settings/product-sections" backLabel="Back to product sections" />
            <ProductSectionsForm isEditMode={false} />
    </div>
  );
}