import Footer from "@/components/common/Footer";
import CartButton from "@/components/common/CartButton";
import PublicPopupModal from "@/components/common/PublicPopupModal";
import CookieConsentBanner from "@/components/common/CookieConsentBanner";
import MobileBottomNav from "@/components/common/MobileBottomNav";
import PageViewTracker from "@/components/common/PageViewTracker";
import Header from "@/components/common/Header";
import StorefrontTheme from "@/components/common/StorefrontTheme";
import CartSync from "@/components/common/CartSync";

// THE single storefront chrome: the finalized homepage Header + Footer and the
// widgets that live with them. Used by app/(pages)/layout.tsx (every public
// route, including "/") and by app/not-found.tsx (so an unknown URL gets the
// same header/footer instead of a bare page). Do not render this inside a
// route that already sits under (pages)/layout.tsx, or the chrome will appear
// twice. Admin (/admin, /login) intentionally does not use it.
export default function StorefrontShell({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col min-h-screen">
      <PageViewTracker />
      <CartSync />
      <Header />
      <div className="flex-1 flex flex-col">
        <StorefrontTheme>{children}</StorefrontTheme>
      </div>
      <CartButton />
      <Footer />
      <PublicPopupModal />
      <CookieConsentBanner />
      <MobileBottomNav />
      {/* Constant (never animates) so the page height - and therefore scroll range - does not change when the nav hides. */}
      <div className="h-[calc(3.5rem+1px+env(safe-area-inset-bottom,0px))] md:hidden" aria-hidden="true" data-testid="mobile-nav-spacer" />
    </div>
  );
}
