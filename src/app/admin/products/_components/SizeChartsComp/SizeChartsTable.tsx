import { Table } from "antd";
import type { TablePaginationConfig } from "antd/es/table";
import { SizeChart } from "./sizeChart";
import TableActionBtn from "@/app/admin/_components/common/TableActionBtn";
import { SerialNo } from "@/app/admin/utils/SerialNo";
import Image from "next/image";
import { useDeleteSizeChart } from "@/hooks/useSizeChart";

interface SizeChartsTableProps {
  dataSource: SizeChart[];
  isLoading?: boolean;
  pagination: TablePaginationConfig;
}

const SizeChartsTable = ({
  dataSource,
  isLoading,
  pagination,
}: SizeChartsTableProps) => {
  const { mutate: deleteSizeChart } = useDeleteSizeChart();

  const columns = [
    typeof SerialNo === "function"
      ? SerialNo(pagination.current ?? 1, pagination.pageSize ?? 10)
      : SerialNo,
    {
      title: "Image",
      dataIndex: "image",
      key: "image",
      render: (url: string) =>
        url ? (
          <Image
            width={40}
            height={40}
            src={url}
            alt="size chart"
            className="w-10 h-10 object-cover rounded border border-border-subtle"
          />
        ) : (
          <div className="w-10 h-10 bg-surface-muted rounded border border-border-subtle flex items-center justify-center text-[10px] text-text-muted">
            N/A
          </div>
        ),
    },
    {
      title: "Title",
      dataIndex: "title",
      key: "title",
      render: (text: string) => (
        <span className="font-medium text-text-secondary">{text}</span>
      ),
    },
    {
      title: "Status",
      dataIndex: "isActive",
      key: "isActive",
      render: (isActive: boolean) => (
        <span
          className={`px-2 py-1 rounded-full text-xs font-medium ${
            isActive
              ? "bg-tertiary/10 text-tertiary"
              : "bg-surface-muted text-text-secondary"
          }`}
        >
          {isActive ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      title: "Action",
      dataIndex: "action",
      key: "action",
      render: (_: string, record: SizeChart) => (
        <TableActionBtn
          id={record.id}
          editPath={`/admin/products/size-charts/${record.id}`}
          onDelete={() => deleteSizeChart(record.id)}
        />
      ),
    },
  ];

  return (
    <div className="overflow-x-auto rounded-lg border border-border-subtle">
      <Table
        columns={columns}
        dataSource={dataSource}
        rowKey="id"
        loading={isLoading}
        pagination={pagination}
        className="border-0"
        rowClassName="hover:bg-surface-bg transition-colors duration-150"
      />
    </div>
  );
};

export default SizeChartsTable;
