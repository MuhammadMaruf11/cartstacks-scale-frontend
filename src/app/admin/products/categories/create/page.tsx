import AdminPageHeader from "../../../_components/common/AdminPageHeader";
import { Suspense } from "react";
import CategoryFormComp from "../../_components/CategoriesComp/CategoryFormComp";

// The form reads ?parentId= ("Add child" links), which needs a Suspense boundary.
const CreateCategoryPage = () => {
  return (
    <div className="space-y-5">
      <AdminPageHeader title="Create Category" description="Fill in the details and save." backHref="/admin/products/categories" backLabel="Back to categories" />
            <Suspense fallback={null}>
        <CategoryFormComp />
      </Suspense>
    </div>
  );
};

export default CreateCategoryPage;
