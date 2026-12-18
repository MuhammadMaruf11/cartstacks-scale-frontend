import IncompleteCheckoutsClient from "./_components/IncompleteCheckoutsClient";

export const metadata = { title: "Incomplete Checkouts" };

export default function IncompleteCheckoutsPage() {
  return (
    <div>
      <div className="admin-page-header">
        <div className="min-w-0 flex-1">
          <h1 className="admin-page-title">Incomplete Checkout Recovery</h1>
          <p className="admin-page-desc">
            Customers who started checkout but did not finish, the recovery e-mails sent, and the real orders they led to. Separate from abandoned carts.
          </p>
        </div>
      </div>
      <IncompleteCheckoutsClient />
    </div>
  );
}
