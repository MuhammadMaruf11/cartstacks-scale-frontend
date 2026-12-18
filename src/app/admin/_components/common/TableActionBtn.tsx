import { Button, Popconfirm } from "antd";
import { useRouter } from "next/navigation";
import { BiEdit, BiTrash } from "react-icons/bi";

interface Props {
  id: string;
  editPath: string;
  onDelete: (id: string) => void;
}

const TableActionBtn = ({ id, editPath, onDelete }: Props) => {
  const router = useRouter();
  return (
    <div className="flex items-center gap-2">
      <Button
        onClick={() => router.push(editPath)}
        variant="filled"
        color="blue"
        className=" text-sm font-medium"
      >
        <BiEdit />
      </Button>
      <Popconfirm
        title="Are you sure to delete this invoice?"
        onConfirm={() => onDelete(id)}
        okText="Yes"
        cancelText="No"
      >
        <Button variant="filled" color="red" size="small" icon={<BiTrash />} />
      </Popconfirm>
    </div>
  );
};

export default TableActionBtn;
