// Pure rules for how marketing consent, opt-outs and audiences are presented in the admin and on the public
// unsubscribe page. No React, no network: kept separate so the rules can be unit-tested.

export type ConsentStatus = "NONE" | "OPTED_IN" | "WITHDRAWN";
export type SuppressedChannels = { email?: boolean; whatsapp?: boolean; sms?: boolean };

export interface ConsentView {
  label: string;
  /** antd Tag color */
  color: "green" | "orange" | "red" | "default";
  /** can this contact receive marketing messages at all? */
  emailable: boolean;
  hint: string;
}

export const suppressedChannelNames = (s?: SuppressedChannels): string[] =>
  [s?.email && "Email", s?.whatsapp && "WhatsApp", s?.sms && "SMS"].filter(
    (x): x is string => !!x,
  );

/** Having ordered or been imported is NOT consent: only OPTED_IN contacts are marketable. */
export function consentView(
  status: ConsentStatus | undefined,
  suppressed?: SuppressedChannels,
  source?: string | null,
): ConsentView {
  const off = suppressedChannelNames(suppressed);
  if (status === "WITHDRAWN")
    return {
      label: "Withdrawn",
      color: "red",
      emailable: false,
      hint: "Opted out. Not sent any marketing message.",
    };
  if (status === "OPTED_IN") {
    return off.length
      ? {
          label: `Opted in · opted out of ${off.join(", ")}`,
          color: "orange",
          emailable: true,
          hint: `Unsubscribed from ${off.join(", ")}; those channels are never used.`,
        }
      : {
          label: "Opted in",
          color: "green",
          emailable: true,
          hint: "Explicit marketing consent is on record.",
        };
  }
  if (source === "legacy_signup")
    return {
      label: "Legacy sign-up · not confirmed",
      color: "default",
      emailable: false,
      hint: "Signed up through the storefront form before consent was recorded. Not emailed until the owner confirms legacy sign-ups.",
    };
  return {
    label: "No consent",
    color: "default",
    emailable: false,
    hint: "Saved, but not sent marketing messages until consent is recorded.",
  };
}

export const MIN_LEGACY_NOTE = 20;

/** null = valid. The note is the evidence for opting a whole group in, so it must be a real statement. */
export function legacyConfirmError(confirmed: boolean, note: string): string | null {
  if (!confirmed) return "Tick the confirmation to continue";
  return note.trim().length >= MIN_LEGACY_NOTE
    ? null
    : `Explain why these sign-ups count as consent (at least ${MIN_LEGACY_NOTE} characters)`;
}

/** Evidence line for the tooltip: how and when consent was recorded. */
export function consentEvidence(c: {
  consentAt?: string | null;
  consentSource?: string | null;
  consentNote?: string | null;
}): string {
  if (!c.consentAt && !c.consentSource) return "No consent evidence recorded";
  const when = c.consentAt ? new Date(c.consentAt).toLocaleString() : "unknown time";
  const how: Record<string, string> = {
    signup_form: "storefront sign-up form",
    admin_manual: "recorded by an admin",
    import_confirmed: "confirmed at import",
    reconsent: "re-consent recorded by an admin",
    legacy_signup: "storefront sign-up (before evidence was recorded; not confirmed)",
    legacy_confirmed: "legacy sign-ups confirmed by an admin",
  };
  const src = c.consentSource ? (how[c.consentSource] ?? c.consentSource) : "unknown source";
  return `${when} · ${src}${c.consentNote ? ` · ${c.consentNote}` : ""}`;
}

export const MIN_IMPORT_NOTE = 10;
export const MIN_CONSENT_NOTE = 5;

/** null = valid. Confirming consent for a whole file needs a real description of where it came from. */
export function importConsentError(confirmed: boolean, note: string): string | null {
  if (!confirmed) return null;
  return note.trim().length >= MIN_IMPORT_NOTE
    ? null
    : `Describe where this list came from and how consent was collected (at least ${MIN_IMPORT_NOTE} characters)`;
}

/** null = valid. Re-subscribing someone who opted out needs stronger evidence than a first consent. */
export function consentNoteError(note: string, reconsent: boolean): string | null {
  const min = reconsent ? 10 : MIN_CONSENT_NOTE;
  return note.trim().length >= min
    ? null
    : `Describe how consent was obtained (at least ${min} characters)`;
}

export interface AudienceCounts {
  eligible: number;
  skippedInvalid: number;
  excluded: { noConsent: number; withdrawn: number; suppressed: number };
  overLimit?: boolean;
  limit?: number;
}

/** The sentence(s) shown next to the Send button, so the number the admin sees is the number that will be sent. */
export function audienceSummary(p: AudienceCounts, channelWord = "message"): {
  headline: string;
  reasons: string[];
  level: "ok" | "warn" | "none";
} {
  const n = (x: number) => x.toLocaleString("en-US");
  const reasons: string[] = [];
  if (p.excluded.noConsent)
    reasons.push(`${n(p.excluded.noConsent)} without marketing consent`);
  if (p.excluded.suppressed)
    reasons.push(`${n(p.excluded.suppressed)} unsubscribed or suppressed`);
  if (p.excluded.withdrawn)
    reasons.push(`${n(p.excluded.withdrawn)} who withdrew consent`);
  if (p.skippedInvalid)
    reasons.push(`${n(p.skippedInvalid)} without a valid address (listed as skipped)`);
  if (p.overLimit)
    return {
      headline: `Too many recipients: a campaign can have at most ${n(p.limit ?? 5000)}. Narrow the selection.`,
      reasons,
      level: "warn",
    };
  if (p.eligible === 0)
    return { headline: `Nobody in this selection can receive a ${channelWord}.`, reasons, level: "none" };
  return {
    headline: `${n(p.eligible)} recipient${p.eligible === 1 ? "" : "s"} will receive this ${channelWord}.`,
    reasons,
    level: "ok",
  };
}

// ---------------------------------------------------------------- public unsubscribe page

export type UnsubscribeView =
  | { kind: "missing" } // no token in the link
  | { kind: "invalid" } // tampered / expired-format / wrong server
  | { kind: "ready"; masked: string; channel: string }
  | { kind: "already"; masked: string; channel: string }
  | { kind: "done"; channel: string };

const CHANNEL_WORD: Record<string, string> = { EMAIL: "emails", WHATSAPP: "WhatsApp messages", SMS: "text messages" };
export const channelWord = (c: string) => CHANNEL_WORD[c] ?? "messages";

/** Maps the /unsubscribe/info response (or its absence) to what the page shows. A GET never unsubscribes. */
export function viewFromInfo(token: string | null, info: unknown): UnsubscribeView {
  if (!token) return { kind: "missing" };
  const i = info as { valid?: boolean; masked?: string; channel?: string; alreadyUnsubscribed?: boolean } | null | undefined;
  if (!i || i.valid !== true || !i.masked || !i.channel) return { kind: "invalid" };
  return i.alreadyUnsubscribed
    ? { kind: "already", masked: i.masked, channel: i.channel }
    : { kind: "ready", masked: i.masked, channel: i.channel };
}

/** Reads `t` from a query string value; tokens are URL-safe so anything else is rejected before any request. */
export function tokenFromParam(v: string | string[] | null | undefined): string | null {
  const t = Array.isArray(v) ? v[0] : v;
  if (!t || t.length > 1200 || !/^v1\.[A-Za-z0-9_-]+$/.test(t)) return null;
  return t;
}

/**
 * PHASE 12B audit fix — what the Quick Import sends as `consent`. A user WITHOUT newsletter.manage_consent can never send
 * confirmed:true (the server also refuses it on preview and commit): the payload is forced to "no consent".
 */
export function quickImportConsentPayload(canManageConsent: boolean, confirmed: boolean, note: string): { confirmed: boolean; note: string } {
  return canManageConsent && confirmed ? { confirmed: true, note: note.trim() } : { confirmed: false, note: "" };
}
