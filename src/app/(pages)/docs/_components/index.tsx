import Link from "next/link";
import siteConfig from "@/config/site.config";
import {
  STATUS,
  RELEASE_APPROVED,
  IMPLEMENTED_PENDING_VERIFICATION,
  RELEASE_BLOCKERS,
  KNOWN_LIMITATIONS,
  DATABASE_REQUIREMENTS,
  RELEASE_HISTORY,
  type Release,
} from "./docsData";

const BADGE: Record<Release["status"], { label: string; className: string }> = {
  current: {
    label: "Current Release",
    className: "bg-green-100 text-green-700",
  },
  candidate: {
    label: "Release Candidate — awaiting approval",
    className: "bg-blue-100 text-blue-700",
  },
  released: {
    label: "Previous Release",
    className: "bg-gray-100 text-gray-600",
  },
  planned: {
    label: "Planned — not yet built",
    className: "bg-amber-100 text-amber-700",
  },
};

const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

function Bullets({
  items,
  className = "",
}: {
  items: string[];
  className?: string;
}) {
  return (
    <ul
      className={`list-disc list-inside space-y-1 text-gray-700 text-sm leading-relaxed ${className}`}
    >
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

function ReleaseCard({ release }: { release: Release }) {
  const badge = BADGE[release.status];
  return (
    <div className="border border-gray-200 rounded-lg p-4">
      <div className="flex flex-wrap items-center gap-2 mb-2">
        <span className="font-bold">V{release.version}</span>
        <span
          className={`text-xs font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full ${badge.className}`}
        >
          {badge.label}
        </span>
        {/* Only releases that actually shipped carry a date; never invent one. */}
        {release.date && (
          <span className="text-xs text-gray-500">
            Released {formatDate(release.date)}
          </span>
        )}
        {release.status === "candidate" && (
          <span className="text-xs text-gray-500">
            Release date to be set on approval
          </span>
        )}
      </div>
      {release.summary && (
        <p className="text-sm text-gray-600 mb-2">{release.summary}</p>
      )}
      <Bullets items={release.notes} />

      {release.highlights && release.highlights.length > 0 && (
        <div className="mt-3">
          <h4 className="text-sm font-semibold text-gray-900 mb-1">
            Highlights
          </h4>
          <Bullets items={release.highlights} />
        </div>
      )}
      {release.knownLimitations && release.knownLimitations.length > 0 && (
        <div className="mt-3">
          <h4 className="text-sm font-semibold text-gray-900 mb-1">
            Known limitations
          </h4>
          <Bullets items={release.knownLimitations} />
        </div>
      )}
      {release.migrationNotes && release.migrationNotes.length > 0 && (
        <div className="mt-3">
          <h4 className="text-sm font-semibold text-gray-900 mb-1">
            Migration notes
          </h4>
          <Bullets items={release.migrationNotes} />
        </div>
      )}
    </div>
  );
}

export default function DocsComp() {
  const current = RELEASE_HISTORY.find((r) => r.status === "current");
  const candidates = RELEASE_HISTORY.filter((r) => r.status === "candidate");
  const previous = RELEASE_HISTORY.filter((r) => r.status === "released");
  const upcoming = RELEASE_HISTORY.filter((r) => r.status === "planned");

  return (
    <div className="py-8">
      <div className="container mx-auto px-6 max-w-3xl">
        {/* Overview */}
        <header className="mb-10">
          <h1 className="text-3xl font-bold mb-2">Release Notes &amp; Docs</h1>
          <p className="text-gray-600 leading-relaxed">
            A quick overview of what&apos;s in this release, what&apos;s still
            on the way, and where to send feedback.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
            <span className="inline-flex items-center rounded-full bg-primary text-white px-3 py-1 font-semibold">
              Version {siteConfig.appVersion}
            </span>
            <span className="inline-flex items-center rounded-full bg-gray-100 text-gray-700 px-3 py-1 font-medium">
              {STATUS}
            </span>
          </div>
          {!RELEASE_APPROVED && (
            <p className="mt-4 rounded-lg bg-blue-50 border border-blue-100 px-4 py-3 text-sm text-blue-800 leading-relaxed">
              This project has <b>no approved release yet</b>.
              {candidates.length > 0 &&
                ` ${candidates.map((c) => `V${c.version}`).join(", ")} is a release candidate awaiting manual verification and the owner's approval.`}{" "}
              Nothing on this page is confirmed working until that approval.
            </p>
          )}
        </header>

        {/* Current version */}
        <section className="mb-10">
          <h2 className="text-xl font-bold mb-4">Current Release</h2>
          {current ? (
            <ReleaseCard release={current} />
          ) : (
            <p className="text-sm text-gray-600 border border-dashed border-gray-300 rounded-lg p-4">
              No release has been approved yet. The release candidate below is
              awaiting verification.
            </p>
          )}
        </section>

        {/* Release candidate (only while one is awaiting approval) */}
        {candidates.length > 0 && (
          <section className="mb-10">
            <h2 className="text-xl font-bold mb-4">Release Candidate</h2>
            <div className="space-y-4">
              {candidates.map((release) => (
                <ReleaseCard key={release.version} release={release} />
              ))}
            </div>
          </section>
        )}

        {/* Implemented in code, NOT verified */}
        <section className="mb-10">
          <h2 className="text-xl font-bold mb-1">
            Implemented — Pending Verification
          </h2>
          <p className="text-sm text-gray-500 mb-4">
            What the code base contains. None of this is confirmed working until
            it has been manually verified.
          </p>
          <div className="space-y-6">
            {IMPLEMENTED_PENDING_VERIFICATION.map((group) => (
              <div key={group.title}>
                <h3 className="font-semibold text-gray-900 mb-2">
                  {group.title}
                </h3>
                <Bullets items={group.items} />
              </div>
            ))}
          </div>
        </section>

        {/* Outstanding release blockers */}
        <section className="mb-10">
          <h2 className="text-xl font-bold mb-4">Release Blockers</h2>
          <Bullets items={RELEASE_BLOCKERS} />
        </section>

        {/* Known Limitations */}
        <section className="mb-10">
          <h2 className="text-xl font-bold mb-4">Known Limitations</h2>
          <Bullets items={KNOWN_LIMITATIONS} />
        </section>

        {/* Database migration & backup requirements */}
        <section className="mb-10">
          <h2 className="text-xl font-bold mb-4">
            Database Migration &amp; Backup Requirements
          </h2>
          <Bullets items={DATABASE_REQUIREMENTS} />
        </section>

        {/* Previous versions */}
        <section className="mb-10">
          <h2 className="text-xl font-bold mb-4">Previous Releases</h2>
          {previous.length > 0 ? (
            <div className="space-y-4">
              {previous.map((release) => (
                <ReleaseCard key={release.version} release={release} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-600">
              No previous releases are recorded for this project.
            </p>
          )}
        </section>

        {/* Upcoming versions — plans, not promises */}
        {upcoming.length > 0 && (
          <section className="mb-10">
            <h2 className="text-xl font-bold mb-1">Upcoming Versions</h2>
            <p className="text-sm text-gray-500 mb-4">
              Planned work only — not yet scoped, built or scheduled.
            </p>
            <div className="space-y-4">
              {upcoming.map((release) => (
                <ReleaseCard key={release.version} release={release} />
              ))}
            </div>
          </section>
        )}

        {/* FAQ / Contact — reuses the existing pages, no duplicate systems */}
        <section className="border-t border-gray-200 pt-8">
          <h2 className="text-xl font-bold mb-2">Questions or feedback?</h2>
          <p className="text-gray-700 text-sm mb-4 leading-relaxed">
            Check the FAQ for common questions, or send feedback through the
            contact form — it helps shape what lands in the next patch release.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/queries"
              className="inline-block px-5 py-2.5 bg-black text-white rounded-lg font-medium text-sm hover:bg-gray-800 transition-colors"
            >
              View FAQ
            </Link>
            <Link
              href="/contact"
              className="inline-block px-5 py-2.5 border border-gray-300 rounded-lg font-medium text-sm hover:bg-gray-50 transition-colors"
            >
              Contact / Send Feedback
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
