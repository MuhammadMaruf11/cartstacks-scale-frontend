/* eslint-disable @typescript-eslint/no-explicit-any */

export const MissionVision = ({ content }: any) => (
  <section className="bg-surface-bg py-20">
    <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 md:grid-cols-2 gap-8">
      {/* Our Mission */}
      <div className="storefront-content-card rounded-2xl border p-6 shadow-sm sm:p-8">
        <h3 className="text-2xl font-bold text-slate-800 mb-4">Our Mission</h3>
        {content?.missionText ? (
          <div
            className="text-slate-600 leading-relaxed [&>p]:mb-2 last:[&>p]:mb-0"
            dangerouslySetInnerHTML={{ __html: content.missionText }}
          />
        ) : (
          <p className="text-slate-400 italic">
            No mission statement available.
          </p>
        )}
      </div>

      {/* Our Vision */}
      <div className="storefront-content-card rounded-2xl border p-6 shadow-sm sm:p-8">
        <h3 className="text-2xl font-bold text-slate-800 mb-4">Our Vision</h3>
        {content?.visionText ? (
          <div
            className="text-slate-600 leading-relaxed [&>p]:mb-2 last:[&>p]:mb-0"
            dangerouslySetInnerHTML={{ __html: content.visionText }}
          />
        ) : (
          <p className="text-slate-400 italic">
            No vision statement available.
          </p>
        )}
      </div>
    </div>
  </section>
);
