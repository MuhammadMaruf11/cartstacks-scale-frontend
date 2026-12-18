"use client";

import Link from "next/link";
import { Alert, Tabs } from "antd";
import NewsletterCampaignTable from "./_components/NewsletterCampaignTable";
import NewsletterContacts from "./_components/NewsletterContacts";
import NewsletterManualRecipients from "./_components/NewsletterManualRecipients";
import NewsletterSuppressions from "./_components/NewsletterSuppressions";
import { useNewsletterAccess } from "@/hooks/useNewsletterAccess";

// Tabs, pages and actions are shown only to admins holding the matching newsletter.* permission. This is a
// usability layer: the backend enforces every permission on every route.
export default function NewsletterPage() {
  const a = useNewsletterAccess();
  const items = [
    ...(a.canView
      ? [
          {
            key: "campaigns",
            label: "Campaigns",
            children: <NewsletterCampaignTable />,
          },
        ]
      : []),
    ...(a.canManageContacts
      ? [
          {
            key: "contacts",
            label: "Subscribers",
            children: <NewsletterContacts />,
          },
        ]
      : []),
    ...(a.canManageManual
      ? [
          {
            key: "manual",
            label: "Manual Bulk Email",
            children: <NewsletterManualRecipients />,
          },
        ]
      : []),
    ...(a.canManageConsent
      ? [
          {
            key: "optouts",
            label: "Opt-outs",
            children: <NewsletterSuppressions />,
          },
        ]
      : []),
  ];
  return (
    <div>
      <div className="admin-page-header">
        <div className="min-w-0 flex-1">
          <h1 className="admin-page-title">Newsletter</h1>
          <p className="admin-page-desc">
            Email, WhatsApp and SMS campaigns to subscribers, manual bulk
            recipients, customers and order-confirmed customers.
          </p>
        </div>
        {(a.canSend || a.canManageCampaigns) && a.canSend && (
          <Link
            href="/admin/settings/newsletter/create"
            className="admin-btn admin-btn-primary"
          >
            Send New Campaign
          </Link>
        )}
      </div>
      {a.isLoading ? null : items.length === 0 ? (
        <Alert
          type="warning"
          showIcon
          title="You do not have permission to view the Newsletter."
        />
      ) : (
        <Tabs items={items} />
      )}
    </div>
  );
}
