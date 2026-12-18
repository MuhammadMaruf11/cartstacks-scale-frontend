import AdminPageHeader from "../../../_components/common/AdminPageHeader";
import { Suspense } from "react";
import CategoryFormComp from "../../_components/CategoriesComp/CategoryFormComp";

const EditCategoryPage = async ({
  params,
}: {
  params: Promise<{ id: string }>;
}) => {
  const id = (await params).id;
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Edit Category" description="Update the details and save your changes." backHref="/admin/products/categories" backLabel="Back to categories" />
            <Suspense fallback={null}>
        <CategoryFormComp id={id} />
      </Suspense>
    </div>
  );
};

export default EditCategoryPage;
