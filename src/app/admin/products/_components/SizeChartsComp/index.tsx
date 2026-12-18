"use client";
import { useState } from "react";
import { useDebounce } from "@/hooks/useDebounce";
import SizeChartsFilters from "./SizeChartsFilters";
import SizeChartsTable from "./SizeChartsTable";
import TableError from "@/app/admin/_components/ui/TableError";
import { useSizeCharts } from "@/hooks/useSizeChart";

const SizeChartsContainer = () => {
  const [searchText, setSearchText] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const debouncedSearchText = useDebounce(searchText, 300);

  const { data, isLoading, error, refetch } = useSizeCharts({
    search: debouncedSearchText,
    page,
    limit,
  });

  const response = data?.data;
  const sizeChartsList = response?.data || [];
  const meta = response?.meta;

  if (error) return <TableError onRetry={() => refetch()} />;

  return (
    <div>
      <div className="admin-page-header">

        <div className="min-w-0 flex-1">
<h1 className="admin-page-title">Size Charts</h1>
        <div className="admin-page-desc text-sm text-text-secondary/80">
          Showing {sizeChartsList.length} of {meta?.total ?? 0} size charts
        </div>
</div>
      </div>

      <div className="admin-card">
        <SizeChartsFilters
          searchText={searchText}
          onSearchChange={(val) => {
            setSearchText(val);
            setPage(1); // সার্চ করলে পেজ ১-এ ফিরে যাবে
          }}
        />

        <SizeChartsTable
          dataSource={sizeChartsList}
          isLoading={isLoading}
          pagination={{
            current: meta?.page ?? page,
            pageSize: meta?.limit ?? limit,
            total: meta?.total ?? 0,
            onChange: (newPage: number, newPageSize: number) => {
              setPage(newPage);

              if (newPageSize !== limit) {
                setLimit(newPageSize);
                setPage(1);
              }
            },
          }}
        />
      </div>
    </div>
  );
};

export default SizeChartsContainer;
