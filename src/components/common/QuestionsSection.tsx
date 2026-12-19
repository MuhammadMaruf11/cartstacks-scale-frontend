"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  useAskQuestion,
  usePublicQuestions,
  type PublicQuestion,
  type QuestionSource,
  type Target,
} from "@/hooks/useQuestions";
import { useCustomerSession } from "@/hooks/useCustomerSession";
import { useMyProfile } from "@/hooks/useAccountAuth";
import { defaultAskerName, NAME_MAX, QUESTION_MAX, validateAskForm } from "@/lib/askerName";

const fmt = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";

const INPUT =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary disabled:bg-slate-50";

function AskForm({ target, loginCallback }: { target: Target; loginCallback?: string }) {
  const uid = useId();
  const [question, setQuestion] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState(""); // honeypot: hidden from people, bots fill it
  const [touched, setTouched] = useState(false);
  const [sent, setSent] = useState(false);
  const nameEdited = useRef(false);
  const ask = useAskQuestion();

  // Guests may still ask. A signed-in customer is recognised by the API (account linked to the question);
  // prefill the public display name in the short form reviews use ("Rahim K."). It stays editable.
  const { isLoggedIn } = useCustomerSession();
  const { data: profileRes } = useMyProfile({ enabled: isLoggedIn });
  const profile = profileRes?.data ?? profileRes;
  const profileName: string | undefined = isLoggedIn ? profile?.name : undefined;
  useEffect(() => {
    if (profileName && !nameEdited.current) setName(defaultAskerName(profileName));
  }, [profileName]);

  const errors = validateAskForm({ question, name, email });
  const show = (k: keyof typeof errors) => (touched ? errors[k] : undefined);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (ask.isPending || Object.keys(errors).length > 0) return;
    ask.mutate(
      { ...target, question: question.trim(), name: name.trim(), email: email.trim() || undefined, website },
      {
        onSuccess: () => {
          setSent(true);
          setQuestion("");
          setTouched(false);
        },
      },
    );
  };

  if (sent) {
    return (
      <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-tertiary">
        <p className="font-semibold">Thanks, your question was sent.</p>
        <p className="mt-1">
          Our team will answer it, and it will appear here once it is answered.{" "}
          <button type="button" onClick={() => setSent(false)} className="font-semibold underline focus-visible:outline-2 focus-visible:outline-primary">
            Ask another question
          </button>
        </p>
      </div>
    );
  }

  const qId = `${uid}-question`;
  const nId = `${uid}-name`;
  const eId = `${uid}-email`;
  return (
    <form onSubmit={submit} noValidate className="space-y-3 rounded-xl border border-border-subtle bg-surface-bg p-4">
      <h3 className="text-sm font-bold text-primary">Ask a question</h3>
      {isLoggedIn ? (
        <p className="text-xs text-text-secondary">You are signed in, so your question is linked to your account.</p>
      ) : (
        <p className="text-xs text-text-secondary">
          You can ask as a guest.{" "}
          <Link
            href={`/account/login${loginCallback ? `?callbackUrl=${encodeURIComponent(loginCallback)}` : ""}`}
            className="font-semibold text-secondary underline focus-visible:outline-2 focus-visible:outline-primary"
          >
            Log in
          </Link>{" "}
          to link it to your account.
        </p>
      )}
      <div>
        <label htmlFor={qId} className="mb-1 block text-sm font-semibold text-primary">
          Your question
        </label>
        <textarea
          id={qId}
          rows={3}
          maxLength={QUESTION_MAX}
          value={question}
          disabled={ask.isPending}
          onChange={(e) => setQuestion(e.target.value)}
          aria-invalid={!!show("question")}
          aria-describedby={`${qId}-hint`}
          className={INPUT}
        />
        <div id={`${qId}-hint`} className="mt-1 flex items-start justify-between gap-3 text-xs">
          <span role={show("question") ? "alert" : undefined} className={show("question") ? "text-sm text-red-600" : "text-text-muted"}>
            {show("question") ?? "Please don't include personal or payment details."}
          </span>
          <span className="shrink-0 tabular-nums text-text-muted" aria-hidden="true">
            {question.length}/{QUESTION_MAX}
          </span>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={nId} className="mb-1 block text-sm font-semibold text-primary">
            Name <span className="font-normal text-text-muted">(shown with your question)</span>
          </label>
          <input
            id={nId}
            value={name}
            maxLength={NAME_MAX}
            disabled={ask.isPending}
            onChange={(e) => {
              nameEdited.current = true;
              setName(e.target.value);
            }}
            aria-invalid={!!show("name")}
            className={INPUT}
            autoComplete="name"
          />
          {show("name") && (
            <p role="alert" className="mt-1 text-sm text-red-600">
              {show("name")}
            </p>
          )}
        </div>
        <div>
          <label htmlFor={eId} className="mb-1 block text-sm font-semibold text-primary">
            Email <span className="font-normal text-text-muted">(optional, never shown)</span>
          </label>
          <input
            id={eId}
            type="email"
            value={email}
            maxLength={120}
            disabled={ask.isPending}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={!!show("email")}
            className={INPUT}
            autoComplete="email"
          />
          {show("email") && (
            <p role="alert" className="mt-1 text-sm text-red-600">
              {show("email")}
            </p>
          )}
        </div>
      </div>
      {/* honeypot */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-9999px", height: 0, overflow: "hidden" }}>
        <label>
          Website
          <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </label>
      </div>
      <button
        type="submit"
        disabled={ask.isPending}
        className="hp-press w-full rounded-lg bg-primary px-5 py-2.5 text-sm font-bold text-white transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
      >
        {ask.isPending ? "Sending…" : "Submit question"}
      </button>
    </form>
  );
}

// Official FAQ (written by the store team) and customer questions look different on purpose.
function QuestionItem({ q }: { q: PublicQuestion }) {
  const official = q.source === "ADMIN_FAQ";
  return (
    <li
      data-source={q.source}
      className={`rounded-xl border border-border-subtle border-l-4 bg-white p-4 ${official ? "border-l-primary" : "border-l-slate-300"}`}
    >
      <p className="break-words font-semibold text-primary">
        <span aria-hidden="true">Q: </span>
        {q.question}
      </p>
      <p className="mt-2 whitespace-pre-line break-words text-sm text-foreground">
        <span className="font-semibold" aria-hidden="true">
          A:{" "}
        </span>
        {q.answer}
      </p>
      <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-secondary">
        {official ? (
          <>
            <span className="inline-flex rounded-full bg-primary/10 px-2 py-0.5 font-semibold text-primary">Official FAQ</span>
            <span>Answered by the store team{q.answeredAt ? ` · ${fmt(q.answeredAt)}` : ""}</span>
          </>
        ) : (
          <>
            <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">Customer question</span>
            <span>
              Asked by {q.askerName}
              {q.answeredAt ? ` · answered by the store team ${fmt(q.answeredAt)}` : ""}
            </span>
          </>
        )}
      </p>
    </li>
  );
}

interface QuestionsSectionProps {
  target: Target;
  heading?: string;
  /** Only the official FAQ, or only customer questions. Omitted = both (category and general FAQ pages, as before). */
  source?: QuestionSource;
  /** Show the ask form under the list (default true). */
  showAskForm?: boolean;
  pageSize?: number;
  intro?: ReactNode;
  emptyText?: string;
  /** DOM id (default "questions"); give each instance its own when several share a page. */
  anchorId?: string;
  loginCallback?: string;
  /** Render without its own card, for use inside a tab panel. */
  bare?: boolean;
  footer?: ReactNode;
}

// Q&A for a product, a category or the general FAQ page. Shows only entries an admin approved and answered,
// one page at a time (never all at once).
export default function QuestionsSection({
  target,
  heading = "Customer Questions & Answers",
  source,
  showAskForm = true,
  pageSize = 5,
  intro,
  emptyText,
  anchorId = "questions",
  loginCallback,
  bare = false,
  footer,
}: QuestionsSectionProps) {
  const headingId = useId();
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, isFetching, refetch } = usePublicQuestions(target, page, pageSize, source);
  const meta = data?.meta;
  const empty = emptyText ?? (showAskForm ? "No questions have been answered yet. Be the first to ask." : "Nothing has been published here yet.");

  const body = (
    <>
      <h2 id={headingId} className="mb-2 text-lg font-bold text-primary">
        {heading}
      </h2>
      {intro && <div className="mb-4 text-sm text-text-secondary">{intro}</div>}
      {isError ? (
        <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          We couldn&apos;t load this right now.{" "}
          <button type="button" onClick={() => refetch()} className="font-semibold underline">
            Try again
          </button>
        </p>
      ) : isLoading ? (
        <div className="mb-4 h-20 animate-pulse rounded-lg bg-surface-muted" aria-busy="true" />
      ) : data && data.data.length > 0 ? (
        <ul className={`mb-4 space-y-3 ${isFetching ? "opacity-60" : ""}`}>
          {data.data.map((q) => (
            <QuestionItem key={q.id} q={q} />
          ))}
        </ul>
      ) : (
        <p className="mb-4 rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-text-secondary">{empty}</p>
      )}

      {meta && meta.totalPages > 1 && (
        <nav className="mb-4 flex items-center justify-between gap-2 text-sm" aria-label="Question pages">
          <button type="button" disabled={page <= 1 || isFetching} onClick={() => setPage((p) => Math.max(1, p - 1))} className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold disabled:opacity-40">
            ← Previous
          </button>
          <span className="text-text-secondary" aria-live="polite">
            Page {meta.page} of {meta.totalPages}
          </span>
          <button type="button" disabled={page >= meta.totalPages || isFetching} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold disabled:opacity-40">
            Next →
          </button>
        </nav>
      )}
      {footer && <div className="mb-4">{footer}</div>}
      {showAskForm && <AskForm target={target} loginCallback={loginCallback} />}
    </>
  );

  return (
    <section id={anchorId} className="mx-auto w-full max-w-7xl scroll-mt-40" aria-labelledby={headingId}>
      {bare ? body : <div className="rounded-xl border border-border-subtle bg-white p-4 shadow-xs sm:p-6">{body}</div>}
    </section>
  );
}
