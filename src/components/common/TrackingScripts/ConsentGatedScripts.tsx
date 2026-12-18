"use client";

import { useEffect, useState } from "react";
import Script from "next/script";
import { getStoredConsent } from "@/components/common/CookieConsentBanner";
import { applyConsentToVendors, isTrackingAllowed } from "@/lib/analyticsConsent";

interface Props {
  gtmId?: string;
  metaPixelId?: string;
  consentRequired: boolean | undefined;
  customScripts?: { headerScript?: string; bodyScript?: string; footerScript?: string } | null;
}

// Unknown consent configuration fails closed. Explicitly disabled consent
// allows scripts; otherwise only an accepted choice does. Custom snippets use
// this same gate so they cannot bypass the policy.
export default function ConsentGatedScripts({
  gtmId,
  metaPixelId,
  consentRequired,
  customScripts,
}: Props) {
  const [canLoad, setCanLoad] = useState(isTrackingAllowed(consentRequired, null));

  useEffect(() => {
    if (consentRequired === false) {
      setCanLoad(true);
      return;
    }
    if (consentRequired === undefined) {
      setCanLoad(false);
      applyConsentToVendors(window as Parameters<typeof applyConsentToVendors>[0], false);
      return;
    }
    const check = () => setCanLoad(isTrackingAllowed(consentRequired, getStoredConsent()));
    check();
    window.addEventListener("cookie-consent-changed", check);
    return () => window.removeEventListener("cookie-consent-changed", check);
  }, [consentRequired]);

  // Revocation: already-loaded vendors cannot be unloaded, so tell them consent is withdrawn
  // (Meta Pixel consent revoke + GTM Consent Mode update). Unknown configuration also denies consent.
  const vendorConsentAllowed = isTrackingAllowed(consentRequired, canLoad ? "accepted" : null);
  useEffect(() => {
    if (consentRequired === false) return;
    applyConsentToVendors(
      window as Parameters<typeof applyConsentToVendors>[0],
      vendorConsentAllowed,
    );
  }, [vendorConsentAllowed, consentRequired]);

  if (!canLoad) return null;

  return (
    <>
      {gtmId && (
        <Script id="gtm-script" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtmId}');`}
        </Script>
      )}
      {metaPixelId && (
        <Script id="meta-pixel-script" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${metaPixelId}');fbq('track','PageView');`}
        </Script>
      )}
      {customScripts?.headerScript && (
        <Script id="custom-header-script" strategy="afterInteractive">{customScripts.headerScript}</Script>
      )}
      {customScripts?.bodyScript && (
        <Script id="custom-body-script" strategy="afterInteractive">{customScripts.bodyScript}</Script>
      )}
      {customScripts?.footerScript && (
        <Script id="custom-footer-script" strategy="lazyOnload">{customScripts.footerScript}</Script>
      )}
    </>
  );
}
