import { RICH_TEXT_CLASS } from "@/lib/richText";
import FooterContacts from "@/components/Others/FooterContacts";
import { getPolicyByType } from "@/services/policiesPublicService";
import { getContactAddresses } from "@/services/contactPublicService";

export default async function BookingComp() {
  const [policy, addresses] = await Promise.all([
    getPolicyByType(),
    getContactAddresses(),
  ]);

  const data = policy?.data?.data || policy?.data || null;
  const bookingData = data?.find((item: any) => item.type === "booking");
  const primaryAddress = addresses?.find((a: any) => a.isPrimary) ?? addresses?.[0] ?? null;

  return (
    <div className="pt-28">
      <div className="container mx-auto max-w-4xl px-4 pb-10 pt-4">
        <div className="storefront-content-card rounded-2xl border p-5 shadow-sm sm:p-8">
        {bookingData ? (
          <div>
            <h1 className="text-2xl font-bold mb-6 text-secondary">Booking Policy</h1>
            <div
              className={RICH_TEXT_CLASS}
              dangerouslySetInnerHTML={{ __html: bookingData?.content }}
            />
          </div>
        ) : (
          <div>
            <h1 className="text-2xl font-bold mb-4 text-secondary">Booking Policy</h1>
            <p className="text-slate-700 leading-relaxed mb-8">
              This page hasn&apos;t been set up yet. Please check back soon.
            </p>
          </div>
        )}
        </div>
        <div className="mt-6"><FooterContacts address={primaryAddress} /></div>
      </div>
    </div>
  );
}
