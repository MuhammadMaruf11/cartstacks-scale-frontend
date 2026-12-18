// After an admin saves a Campaign / Flash Sale, expire the storefront's promotion data right away
// (instead of waiting out the 30-60 s fetch cache). Fire-and-forget: the save has already
// succeeded, so a failure here only means the old cache window applies.
import siteConfig from "@/config/site.config";
import { getCsrfToken } from "@/lib/authTransport";

export function refreshStorefrontPromotions(): void {
  void getCsrfToken(siteConfig.publicBaseUrl).then((token) => fetch("/api/storefront-revalidate", {
    method: "POST", credentials: "same-origin", headers: { "X-CSRF-Token": token },
  })).catch(() => {});
}
