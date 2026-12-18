/* eslint-disable @typescript-eslint/no-explicit-any */

export const SerialNo = (page = 1, pageSize = 10) => ({
  title: "Sl No.",
  dataIndex: "slNo",
  key: "slNo",
  render: (_: any, __: any, index: number) => (
    <span className="font-medium text-text-secondary">
      {(page - 1) * pageSize + index + 1}
    </span>
  ),
});
