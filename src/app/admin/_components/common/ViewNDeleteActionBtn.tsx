/* eslint-disable @typescript-eslint/no-explicit-any */
import { Button, Popconfirm } from "antd";
import toast from "react-hot-toast";
import { EyeOutlined, DeleteOutlined } from "@ant-design/icons";
import { InvoiceData } from "../../sales/_components/constant/InvoiceData";

interface Props {
  setState: any;
  record: any;
  setSelectedState: any;
  setIsModalOpen: any;
}

const ViewNDeleteActionBtn = ({
  setState,
  record,
  setSelectedState,
  setIsModalOpen,
}: Props) => {
  // Handle Delete Invoice (No Edit/Create allowed as per requirement)
  const handleDelete = (id: string) => {
    setState((prev: any[]) => prev.filter((inv) => inv.id !== id));
    toast.success("Invoice deleted successfully!");
  };

  // Open Invoice View Modal
  const handleViewInvoice = (record: InvoiceData) => {
    setSelectedState(record);
    setIsModalOpen(true);
  };
  return (
    <div className="flex items-center gap-2">
      <Button
        variant="filled"
        color="blue"
        icon={<EyeOutlined />}
        onClick={() => handleViewInvoice(record)}
      />
      <Popconfirm
        title="Are you sure to delete this invoice?"
        onConfirm={() => handleDelete(record.id)}
        okText="Yes"
        cancelText="No"
      >
        <Button
          variant="filled"
          color="red"
          size="small"
          icon={<DeleteOutlined />}
        />
      </Popconfirm>
    </div>
  );
};

export default ViewNDeleteActionBtn;
