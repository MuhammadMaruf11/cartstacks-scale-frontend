// Default public display name for a signed-in customer's question: "Rahim Khan" -> "Rahim K."
// (same convention as reviews: the full account name is not shown publicly). The customer can edit it.
export function defaultAskerName(fullName: unknown): string {
  const parts = (typeof fullName === "string" ? fullName : "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}

// Client-side mirror of the server rules (the API is the real enforcement).
export const QUESTION_MIN = 10;
export const QUESTION_MAX = 500;
export const NAME_MIN = 2;
export const NAME_MAX = 60;
const RESERVED = new Set(["bikubuy", "bikubuyteam", "bikubuysupport", "bikubuyadmin", "bikubuystaff", "bikubuyofficial"]);
const squash = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

export interface AskErrors {
  question?: string;
  name?: string;
  email?: string;
}

/** Field errors for the ask form; an empty object means it can be sent. */
export function validateAskForm(v: { question: string; name: string; email?: string }): AskErrors {
  const errors: AskErrors = {};
  const q = v.question.trim();
  const n = v.name.trim();
  if (q.length < QUESTION_MIN) errors.question = `Please write at least ${QUESTION_MIN} characters.`;
  else if (q.length > QUESTION_MAX) errors.question = `Please keep your question under ${QUESTION_MAX} characters.`;
  if (n.length < NAME_MIN) errors.name = "Please enter your name.";
  else if (n.length > NAME_MAX) errors.name = `Please keep your name under ${NAME_MAX} characters.`;
  else if (RESERVED.has(squash(n))) errors.name = "Please choose a different name.";
  const e = (v.email ?? "").trim();
  if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) errors.email = "Please enter a valid email address, or leave it empty.";
  return errors;
}
