import VisitorAnalyticsClient from "./_components/VisitorAnalyticsClient";

export const metadata = { title: "Visitor Analytics" };

export default function VisitorAnalyticsPage() {
  return (
    <div>
      <div className="admin-page-header">
        <div className="min-w-0 flex-1">
          <h1 className="admin-page-title">Visitor Analytics</h1>
          <p className="admin-page-desc">
            Who visits the storefront and how much, for the period you choose (Asia/Dhaka days). First-party, privacy-conscious tracking: only totals are shown or exported, never visitor identities.
          </p>
        </div>
      </div>
      <VisitorAnalyticsClient />
    </div>
  );
}
