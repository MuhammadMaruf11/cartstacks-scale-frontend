import Link from "next/link";
import PopupModalTable from "./PopupModalTable";

export default function PopupModalComp() {
  return (
    <div className="">
      <div className=" mx-auto">
        <div className="admin-page-header">

          <div className="min-w-0 flex-1">
<h1 className="admin-page-title">
            Popup Modal Management
          </h1>
<p className="admin-page-desc">Popups displayed to storefront visitors.</p>
</div>
          <Link
            href="/admin/settings/popup-modal/create"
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
            Add New Popup
          </Link>
        </div>

        <PopupModalTable />
      </div>
    </div>
  );
}
