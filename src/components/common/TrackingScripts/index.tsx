import { getPublicSetting } from "@/services/settingsPublicService";
import ConsentGatedScripts from "./ConsentGatedScripts";
import { resolveConsentRequirement } from "@/lib/analyticsConsent";

// Server component — reads only the public-safe tracking IDs (never the
// secrets, which live under a separate admin-only settings key). GTM/Pixel
// and admin-authored custom snippets share one consent gate. Custom code is
// arbitrary and must not become a route around the configured consent policy.
export default async function TrackingScripts() {
  const [tracking, customScript, cookiesConfig] = await Promise.all([
    getPublicSetting("tracking_public"),
    getPublicSetting("custom_script"),
    getPublicSetting("cookies_agreement"),
  ]);

  const consentRequired = resolveConsentRequirement(cookiesConfig);

  return (
    <>
      {(tracking || customScript) && (
        <ConsentGatedScripts
          gtmId={tracking?.gtmId}
          metaPixelId={tracking?.metaPixelId}
          consentRequired={consentRequired}
          customScripts={customScript}
        />
      )}
    </>
  );
}
