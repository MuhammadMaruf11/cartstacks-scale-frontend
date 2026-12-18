"use client";

import ContactMessageTable from "./ContactMessageTable";

export default function ContactMessageComp() {
  return (
    <div className="space-y-6">
      <div className="admin-page-header">

        <div className="min-w-0 flex-1">
<h1 className="admin-page-title">Contact Messages</h1>
<p className="admin-page-desc">Messages submitted through the public contact form.</p>
</div>
      </div>

      <ContactMessageTable />
    </div>
  );
}
