// Rules for the storefront's promotional popup (PublicPopupModal). Pure, so they can be unit-tested.
//
// The popup is for shoppers. It must never appear in the Homepage Builder, whose live preview is the storefront
// rendered inside an iframe (/homepage-preview): there it opened over the editor every time the builder (or its
// preview) loaded.

export const POPUP_SESSION_KEY = "dismissed-popup-id";
export const BUILDER_PREVIEW_PATH = "/homepage-preview";

export function isBuilderPreviewPath(pathname: string | null | undefined): boolean {
  const p = (pathname ?? "").split("?")[0].replace(/\/+$/, "");
  return p === BUILDER_PREVIEW_PATH || p.startsWith(`${BUILDER_PREVIEW_PATH}/`);
}

/** False inside the builder preview and whenever the page is embedded in another page (an iframe). */
export function shouldShowPublicPopup(ctx: { pathname: string | null | undefined; inFrame: boolean }): boolean {
  return !ctx.inFrame && !isBuilderPreviewPath(ctx.pathname);
}

type StorageLike = Pick<Storage, "getItem" | "setItem">;

// sessionStorage can throw (blocked cookies, private mode, quota). A popup that can not be dismissed because
// of that would be stuck on screen, so every access is guarded.
export function readDismissedPopupId(storage?: StorageLike): string | null {
  try {
    return (storage ?? window.sessionStorage).getItem(POPUP_SESSION_KEY);
  } catch {
    return null;
  }
}

export function rememberDismissedPopup(id: string, storage?: StorageLike): boolean {
  try {
    (storage ?? window.sessionStorage).setItem(POPUP_SESSION_KEY, id);
    return true;
  } catch {
    return false;
  }
}
