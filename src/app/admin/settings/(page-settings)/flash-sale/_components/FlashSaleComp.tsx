import Link from "next/link";
import FlashSaleTable from "./FlashSaleTable";

export default function FlashSaleComp() {
  return (
    <div className="">
      <div className=" mx-auto">
        <div className="admin-page-header">

          <div className="min-w-0 flex-1">
<h1 className="admin-page-title">
            Flash Sale Management
          </h1>
<p className="admin-page-desc">Time-limited sales with their own pricing.</p>
</div>
          <Link
            href="/admin/settings/flash-sale/create"
            className="admin-btn admin-btn-primary"
          >
            <svg
              className="w-5 h-5 mr-1"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 6v6m0 0v6m0-6h6m-6 0H6"
              />
            </svg>
            Add New Flash Sale
          </Link>
        </div>

        <FlashSaleTable />
      </div>
    </div>
  );
}
