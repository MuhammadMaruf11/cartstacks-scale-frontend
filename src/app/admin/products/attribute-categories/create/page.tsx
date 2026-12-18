import AttributeCategoryForm from "../../_components/AttributeComp/AttributeCategoryForm";

const CreateAttributeCategoryPage = () => {
  return (
    <div className="">
          <div className="admin-page-header">

        <div className="min-w-0 flex-1">
<h1 className="admin-page-title">Create New Attribute Group</h1>
<p className="admin-page-desc">Create a group of related attributes.</p>
</div>
      </div>
      <AttributeCategoryForm />
    </div>
  );
};

export default CreateAttributeCategoryPage;