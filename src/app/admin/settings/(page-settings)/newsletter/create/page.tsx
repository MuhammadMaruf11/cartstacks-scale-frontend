"use client";

import { Alert } from "antd";
import NewsletterCampaignForm from "../_components/NewsletterCampaignForm";
import { useNewsletterAccess } from "@/hooks/useNewsletterAccess";

export default function CreateNewsletterCampaignPage() {
  const access = useNewsletterAccess();
  return (
    <div className="">
      <div className="admin-page-header">
        <div className="min-w-0 flex-1">
          <h1 className="admin-page-title">Send New Campaign</h1>
          <p className="admin-page-desc">
            Choose a channel and recipients, then write your message.
          </p>
        </div>
      </div>
      {access.isLoading ? null : access.canSend && access.canManageCampaigns ? (
        <NewsletterCampaignForm />
      ) : (
        <Alert type="warning" showIcon title="You do not have permission to send campaigns (newsletter.send and newsletter.manage_campaigns are both needed to compose and send)." />
      )}
    </div>
  );
}
