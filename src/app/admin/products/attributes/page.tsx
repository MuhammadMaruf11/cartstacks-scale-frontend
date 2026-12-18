import AttributeContainer from "../_components/AttributeComp";

const AttributePage = () => {
  return (
    <div className="">
          <div className="admin-page-header">

        <div className="min-w-0 flex-1">
<h1 className="admin-page-title">Attributes</h1>
<p className="admin-page-desc">Reusable attributes (such as size or color) used to build product variants.</p>
</div>
      </div>
      <AttributeContainer />
    </div>
  )
}

export default AttributePage