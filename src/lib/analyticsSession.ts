// One anonymous, random per-tab analytics session id, shared by the page-view beacon and the product-event beacon
// (storefront only). Not a user identifier: no login, e-mail, phone or device data goes into it.
export const ANALYTICS_SESSION_KEY = "pv_session_id";

let memoryId: string | null = null;

function randomId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  } catch {
    /* fall through */
  }
  return `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`.padEnd(12, "0");
}

export function getAnalyticsSessionId(): string {
  try {
    let id = sessionStorage.getItem(ANALYTICS_SESSION_KEY);
    if (!id) {
      id = randomId();
      sessionStorage.setItem(ANALYTICS_SESSION_KEY, id);
    }
    return id;
  } catch {
    // sessionStorage unavailable (privacy mode etc.): one id per page lifetime, so every event of this visit shares it.
    if (!memoryId) memoryId = randomId();
    return memoryId;
  }
}
