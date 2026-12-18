import AttributeCategoriesContainer from "../_components/AttributeComp/AttributeCategoriesComp";

const AttributeCategoriesPage = () => {
  return (
    <div className="">
          <div className="admin-page-header">

        <div className="min-w-0 flex-1">
<h1 className="admin-page-title">Attribute Groups</h1>
        <div className="admin-page-desc text-sm text-text-secondary/80">
          Showing 3 of 3 attribute categories
        </div>
</div>
      </div>
      <AttributeCategoriesContainer />
    </div>
  )
}

export default AttributeCategoriesPage