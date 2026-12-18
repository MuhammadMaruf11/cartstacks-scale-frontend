'use client';

import AttributeForm from "../../_components/AttributeComp/AttributeFrom";

const CreateAttributePage = () => {
  return (
    <div className="">
          <div className="admin-page-header">

        <div className="min-w-0 flex-1">
<h1 className="admin-page-title">Create New Attribute</h1>
<p className="admin-page-desc">Define an attribute and its selectable values.</p>
</div>
      </div>
      <AttributeForm />
    </div>
  );
};

export default CreateAttributePage;