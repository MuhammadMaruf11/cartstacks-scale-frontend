"use client";
import ContactAddressTable from "./ContactAddressTable";
import Link from "next/link";

export default function ContactAddressComp() {
  return (
    <div className="space-y-6">
      <div className="admin-page-header">

        <div className="min-w-0 flex-1">
<h1 className="admin-page-title">
          {" "}
          Contact Address Management
        </h1>
<p className="admin-page-desc">Store addresses shown on the Contact page.</p>
</div>
        <Link
          href="/admin/settings/contact-address/create"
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
          Add New Contact Address
        </Link>
      </div>

      <ContactAddressTable />
    </div>
  );
}
