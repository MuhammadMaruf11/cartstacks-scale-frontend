import AttributeForm from "../../_components/AttributeComp/AttributeFrom";


const EditAttributePage = async ({ params }: { params: Promise<{ id: string }> }) => {
  const id = (await params).id;
  return (
    <div className="">
          <div className="admin-page-header">

        <div className="min-w-0 flex-1">
<h1 className="admin-page-title">Edit Attribute</h1>
<p className="admin-page-desc">Update this attribute and its values.</p>
</div>
      </div>
      <AttributeForm id={id} />
    </div>
  );
};

export default EditAttributePage;