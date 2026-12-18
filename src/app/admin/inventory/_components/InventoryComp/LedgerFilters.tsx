'use client';

import { Input, Select, Button, DatePicker } from "antd";
import { SearchOutlined, FilterOutlined } from "@ant-design/icons";

const LedgerFilter = () => {
  return (
    <div className="admin-card grid grid-cols-1 md:grid-cols-4 gap-4 mb-4 p-4">
      <div>
        <Input 
          placeholder="Search by barcode or details..." 
          prefix={<SearchOutlined className="text-text-muted" />}
          className="w-full h-10 rounded-lg"
        />
      </div>
      <div>
        <Select
          placeholder="Select Type"
          className="w-full h-10"
          options={[
            { value: 'opening', label: 'Opening Stock' },
            { value: 'sale', label: 'Sale' },
          ]}
        />
      </div>
      <div>
        <DatePicker className="w-full h-10" placeholder="Select Date" />
      </div>
      <div className="flex gap-2">
        <Button type="primary" icon={<FilterOutlined />} className="h-10 bg-primary hover:bg-primary/90 flex-1">
          Filter
        </Button>
        <Button className="h-10 flex-1">
          Reset
        </Button>
      </div>
    </div>
  );
};

export default LedgerFilter;