import { AboutSection } from "@/app/admin/settings/(page-settings)/about-setup/_components/AboutSectionData";
import { getPublicSetting } from "@/services/settingsPublicService";
import { HeroBanner } from "./HeroBannerSection";
import { StatsSection } from "./StatsSection";
import { MissionVision } from "./MissionVisionSection";

const AboutComp = async () => {
  const [saved, basicInfo] = await Promise.all([
    getPublicSetting("about_setup"),
    getPublicSetting("basic_information"),
  ]);
  // No fallback to fabricated placeholder content here — if the admin
  // hasn't configured About Setup yet, the page shows an honest empty
  // state rather than fake stats/copy.
  const sections: AboutSection[] = saved?.sections ?? [];
  const activeSections = sections
    .filter((sec) => sec.isActive)
    .sort((a, b) => a.sortIndex - b.sortIndex);

  const tradeLicenseNo: string | undefined = basicInfo?.tradeLicenseNo;

  if (activeSections.length === 0) {
    return (
      <div className="pt-28 pb-24 text-center text-slate-500">
        <p>This page hasn&apos;t been set up yet. Please check back soon.</p>
        {tradeLicenseNo && (
          <p className="text-sm mt-4">
            Trade License No: <span className="font-semibold text-slate-700">{tradeLicenseNo}</span>
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="pt-28">
      {activeSections.map((section) => {
        switch (section.type) {
          case "hero_banner":
            return <HeroBanner key={section.id} content={section.content} />;
          case "stats":
            return (
              <StatsSection key={section.id} content={section.content} />
            );
          case "mission_vision":
            return (
              <MissionVision key={section.id} content={section.content} />
            );
          default:
            return null;
        }
      })}

      {/* Configured in Basic Information (Site settings) — see
          BasicInformationForm.tsx. Only rendered when actually set, so an
          unconfigured trade license doesn't leave an empty/broken section
          on the page. */}
      {tradeLicenseNo && (
        <div className="container mx-auto px-6 pb-16 text-center">
          <p className="text-sm text-slate-500">
            Trade License No: <span className="font-semibold text-slate-700">{tradeLicenseNo}</span>
          </p>
        </div>
      )}
    </div>
  );
};

export default AboutComp;
