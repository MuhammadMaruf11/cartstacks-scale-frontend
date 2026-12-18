import AbandonedCartsClient from "./_components/AbandonedCartsClient";

export const metadata = { title: "Abandoned Cart Recovery" };

export default function AbandonedCartsPage() {
  return (
    <div>
      <div className="admin-page-header">
        <div className="min-w-0 flex-1">
          <h1 className="admin-page-title">Abandoned Cart Recovery</h1>
          <p className="admin-page-desc">
            Signed-in customers&apos; inactive carts, the recovery e-mails sent, and the real orders they led to.
          </p>
        </div>
      </div>
      <AbandonedCartsClient />
    </div>
  );
}
