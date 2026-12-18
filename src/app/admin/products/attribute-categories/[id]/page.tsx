import AttributeCategoryForm from "../../_components/AttributeComp/AttributeCategoryForm";


const EditAttributeCategoryPage = async ({ params }: { params: Promise<{ id: string }> }) => {
  const id = (await params).id;
  return (
    <div className="">
          <div className="admin-page-header">

        <div className="min-w-0 flex-1">
<h1 className="admin-page-title">Edit Attribute Group</h1>
<p className="admin-page-desc">Update this attribute group.</p>
</div>
      </div>
      <AttributeCategoryForm id={id} />
    </div>
  );
};

export default EditAttributeCategoryPage;