import NewsletterForm from "@/components/common/NewsletterForm";

// Orange newsletter banner. The form is the site's real newsletter signup
// (POST to the Subscribers endpoint), same as the footer's.
export default function HomeNewsletter({
  title = "Stay in the loop",
  text = "Subscribe to hear about our latest products and offers.",
}: {
  title?: string;
  text?: string;
} = {}) {
  return (
    <section className="home-newsletter mx-auto w-full max-w-7xl px-4">
      <div className="home-newsletter-card flex flex-col items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-orange-500 via-orange-600 to-amber-600 p-6 text-white shadow-md md:flex-row">
        <div>
          <h3 className="text-[18px] font-extrabold md:text-[20px]">
            {title}
          </h3>
          <p className="mt-1 text-[12px] text-white/90">
            {text}
          </p>
        </div>
        <NewsletterForm variant="banner" />
      </div>
    </section>
  );
}
