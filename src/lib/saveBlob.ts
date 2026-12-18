/**
 * Saves a Blob through a temporary <a download> link.
 *
 * The object URL is revoked LATER, not right after click(): some browsers (notably Safari and Firefox) start reading the
 * URL asynchronously, so an immediate revoke can cancel the download or save an empty file. The link is attached to the
 * document for the click (required by older Firefox) and removed straight away.
 */
export const REVOKE_DELAY_MS = 60_000;

interface SaveBlobEnv {
  createObjectURL: (b: Blob) => string;
  revokeObjectURL: (u: string) => void;
  createLink: () => { href: string; download: string; click: () => void; remove: () => void };
  append: (el: unknown) => void;
  setTimer: (fn: () => void, ms: number) => unknown;
}

export function saveBlob(blob: Blob, fileName: string, env?: Partial<SaveBlobEnv>, delayMs = REVOKE_DELAY_MS): void {
  const e: SaveBlobEnv = {
    createObjectURL: (b) => URL.createObjectURL(b),
    revokeObjectURL: (u) => URL.revokeObjectURL(u),
    createLink: () => document.createElement("a"),
    append: (el) => document.body.appendChild(el as Node),
    setTimer: (fn, ms) => setTimeout(fn, ms),
    ...env,
  };
  const url = e.createObjectURL(blob);
  try {
    const a = e.createLink();
    a.href = url;
    a.download = fileName;
    e.append(a);
    a.click();
    a.remove();
  } catch (err) {
    e.revokeObjectURL(url); // nothing was started: do not leak the URL
    throw err;
  }
  e.setTimer(() => e.revokeObjectURL(url), delayMs);
}

/**
 * Message for a failed blob download. With `responseType: "blob"` axios hands the error body over as a Blob, so the
 * server's JSON message (e.g. "The backup file is no longer on disk") has to be read from it before it can be shown.
 */
export async function blobErrorBody(err: unknown): Promise<unknown> {
  const data = (err as { response?: { data?: unknown } })?.response?.data;
  if (typeof Blob !== "undefined" && data instanceof Blob) {
    try {
      return JSON.parse(await data.text());
    } catch {
      return undefined;
    }
  }
  return data;
}
