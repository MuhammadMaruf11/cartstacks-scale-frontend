'use client'
import AttributeCategoryFilters from "./AttributeCategoryFilters";
import AttributeCategoryTable from "./AttributeCategoryTable";

const AttributeCategoriesContainer = () => {
  return (
    <div className="admin-card">
      <AttributeCategoryFilters />
      <AttributeCategoryTable />
    </div>
  );
};

export default AttributeCategoriesContainer;