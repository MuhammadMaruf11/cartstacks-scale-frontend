"use client";

import { useState } from "react";
import AttributeFilters, { AttributeFilterState } from "./AttributeFilters";
import AttributeTable from "./AttributeTable";

const AttributeContainer = () => {
  const [filters, setFilters] = useState<AttributeFilterState>({});
  return (
    <div className="admin-card">
      <AttributeFilters value={filters} onChange={setFilters} />
      <AttributeTable filters={filters} />
    </div>
  );
};

export default AttributeContainer;
