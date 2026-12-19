"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import {
  channelWord,
  tokenFromParam,
  viewFromInfo,
  type UnsubscribeView,
} from "@/lib/newsletterConsent";

type Phase =
  | { phase: "loading" }
  | { phase: "view"; view: UnsubscribeView }
  | { phase: "error"; retry: "load" | "confirm"; view?: UnsubscribeView };

const unwrap = (res: { data?: { data?: unknown } }) => res.data?.data ?? res.data;

// A link NEVER unsubscribes by itself (mail scanners and link previews open links): it only describes the
// request, and the person confirms with a button. The same page works for mail-client "one-click" flows, which
// call the API directly and never reach this page.
export default function UnsubscribeClient() {
  const params = useSearchParams();
  const token = tokenFromParam(params.get("t"));
  const [state, setState] = useState<Phase>({ phase: "loading" });
  const [submitting, setSubmitting] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!token) return setState({ phase: "view", view: { kind: "missing" } });
      setState({ phase: "loading" });
      try {
        const res = await clientApi.get(endpoints.unsubscribe.info, { params: { t: token }, signal });
        setState({ phase: "view", view: viewFromInfo(token, unwrap(res)) });
      } catch (e) {
        if ((e as { code?: string })?.code === "ERR_CANCELED") return;
        setState({ phase: "error", retry: "load" });
      }
    },
    [token],
  );

  useEffect(() => {
    const ctrl = new AbortController();
    void load(ctrl.signal);
    return () => ctrl.abort();
  }, [load]);

  // move focus to the new heading so screen-reader users hear the outcome
  useEffect(() => {
    if (state.phase !== "loading") headingRef.current?.focus();
  }, [state]);

  const confirm = async (view: UnsubscribeView) => {
    if (!token || submitting) return;
    setSubmitting(true);
    try {
      const res = await clientApi.post(endpoints.unsubscribe.confirm, { token });
      const out = unwrap(res) as { channel?: string };
      setState({ phase: "view", view: { kind: "done", channel: out?.channel ?? ("channel" in view ? view.channel : "EMAIL") } });
    } catch (e) {
      const status = (e as { response?: { status?: number } })?.response?.status;
      setState(status === 400 ? { phase: "view", view: { kind: "invalid" } } : { phase: "error", retry: "confirm", view });
    } finally {
      setSubmitting(false);
    }
  };

  const card = "storefront-content-card w-full rounded-2xl border border-border-subtle p-6 text-center shadow-sm sm:p-8";
  const h1 = "text-xl font-bold text-primary outline-none sm:text-2xl";
  const p = "mt-3 text-sm leading-relaxed text-text-secondary";
  const btn =
    "mt-6 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-secondary px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-secondary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary disabled:opacity-60";
  const link = "mt-4 inline-block text-sm font-medium text-secondary underline underline-offset-2";

  if (state.phase === "loading")
    return (
      <div className={card} role="status" aria-live="polite">
        <p className={p}>Checking your link…</p>
      </div>
    );

  if (state.phase === "error")
    return (
      <div className={card} role="alert">
        <h1 ref={headingRef} tabIndex={-1} className={h1}>Something went wrong</h1>
        <p className={p}>We couldn&apos;t complete that just now. Nothing has been changed. Please try again.</p>
        <button
          type="button"
          className={btn}
          disabled={submitting}
          onClick={() => (state.retry === "load" ? void load() : state.view && void confirm(state.view))}
        >
          Try again
        </button>
      </div>
    );

  const v = state.view;
  if (v.kind === "missing" || v.kind === "invalid")
    return (
      <div className={card} role="alert">
        <h1 ref={headingRef} tabIndex={-1} className={h1}>This link doesn&apos;t work</h1>
        <p className={p}>
          {v.kind === "missing"
            ? "The unsubscribe link looks incomplete. Please use the link at the bottom of the email you received."
            : "This unsubscribe link is invalid or incomplete. Please use the link at the bottom of the email you received, or contact us and we will help."}
        </p>
        <Link href="/contact" className={link}>Contact us</Link>
      </div>
    );

  if (v.kind === "done" || v.kind === "already")
    return (
      <div className={card} role="status" aria-live="polite">
        <h1 ref={headingRef} tabIndex={-1} className={h1}>
          {v.kind === "done" ? "You\u2019re unsubscribed" : "You\u2019re already unsubscribed"}
        </h1>
        <p className={p}>
          You won&apos;t receive marketing {channelWord(v.channel)} from us{v.kind === "already" ? " at this address" : ""}.
          Messages about your orders and deliveries are separate and will still reach you.
        </p>
        <p className={p}>Unsubscribed by mistake? <Link href="/contact" className="font-medium text-secondary underline underline-offset-2">Contact us</Link>.</p>
        <Link href="/" className={link}>Back to CartStacks Scale</Link>
      </div>
    );

  return (
    <div className={card}>
      <h1 ref={headingRef} tabIndex={-1} className={h1}>Unsubscribe from marketing {channelWord(v.channel)}?</h1>
      <p className={p}>
        We&apos;ll stop sending marketing {channelWord(v.channel)} to <strong className="break-all text-primary">{v.masked}</strong>.
        Messages about your orders and deliveries are not affected.
      </p>
      <button type="button" className={btn} disabled={submitting} aria-busy={submitting} onClick={() => void confirm(v)}>
        {submitting ? "Unsubscribing…" : "Yes, unsubscribe me"}
      </button>
      <Link href="/" className={link}>No, take me back</Link>
    </div>
  );
}
