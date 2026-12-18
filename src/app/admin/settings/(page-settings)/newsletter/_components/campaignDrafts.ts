// Pure draft handling for the campaign composer (no React) so the state rules can be unit-tested.
// Each channel keeps its OWN draft: switching channels never overwrites or strips another channel's content.

export type DraftChannel = "EMAIL" | "WHATSAPP" | "SMS";
export type Drafts = Record<DraftChannel, string>;

export const emptyDrafts = (): Drafts => ({ EMAIL: "", WHATSAPP: "", SMS: "" });

export const setDraft = (d: Drafts, channel: DraftChannel, value: string): Drafts =>
  d[channel] === value ? d : { ...d, [channel]: value };

/** Rough plain-text rendering used only for the optional "copy email text" helper (the server re-renders authoritatively). */
export function htmlToText(html: string): string {
  return html
    .replace(/<\s*(br|\/p|\/div|\/li|\/h[1-6]|\/tr)\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function isBlank(channel: DraftChannel, value: string): boolean {
  if (channel === "EMAIL") return htmlToText(value).length === 0 && !/<img\b/i.test(value);
  return value.trim().length < 2;
}

/**
 * The body to save/send. `liveEmailHtml` is what the editor holds RIGHT NOW (read straight from the editor
 * instance); it always wins over React state, which may lag behind a keystroke or a pending blur.
 */
export function bodyForSend(channel: DraftChannel, drafts: Drafts, liveEmailHtml?: string | null): string {
  if (channel === "EMAIL") return (liveEmailHtml ?? drafts.EMAIL).trim();
  return drafts[channel].trim();
}
