"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { apiErrorMessage } from "@/lib/apiError";
import { useCartStore, getCartItemKey } from "@/store/cart.store";
import { useCartDrawerStore } from "@/store/cartDrawer.store";
import { useCustomerSession } from "@/hooks/useCustomerSession";
import { isRetryableRedeemError, recoveredLineToCartItem, splitRecoveredLines, tokenFromHash, type RecoveredLine } from "@/lib/abandonedCart";

type Phase =
  | { phase: "checking" }
  | { phase: "invalid"; reason: string }
  | { phase: "ready" }
  | { phase: "working" }
  | { phase: "done"; restored: number; unavailable: string[]; adjusted: string[] }
  | { phase: "error"; message: string; retryable?: boolean };

const PARKED_KEY = "bk_cart_recovery_t";
const unwrap = (res: { data?: { data?: unknown } }) => res.data?.data ?? res.data;

const INVALID_TEXT: Record<string, string> = {
  expired: "This link has expired.",
  used: "This link was already used. Your items may already be in your cart.",
  unavailable: "This cart can no longer be restored.",
  invalid: "This link is not valid.",
};

// Restoring needs the customer to be signed in AS the account the e-mail was sent to (the server checks this from the
// login token, never from anything in the link). Items are put back at today's price and stock: nothing from the old
// cart is promised, and checkout re-checks everything again.
export default function RecoverClient() {
  const { isLoggedIn } = useCustomerSession();
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [state, setState] = useState<Phase>({ phase: "checking" });
  const addItem = useCartStore((s) => s.addItem);
  const openDrawer = useCartDrawerStore((s) => s.open);

  // The token comes from the URL fragment. Across the sign-in redirect it is parked in sessionStorage (this tab only) so
  // it never travels in the login page's query string / server logs.
  useEffect(() => {
    let t = tokenFromHash(window.location.hash);
    try {
      if (t) window.sessionStorage.setItem(PARKED_KEY, t);
      else t = tokenFromHash(`#t=${window.sessionStorage.getItem(PARKED_KEY) ?? ""}`);
    } catch { /* storage blocked: the link itself still works while signed in */ }
    setToken(t);
  }, []);

  useEffect(() => {
    if (token === undefined) return;
    if (!token) { setState({ phase: "invalid", reason: "invalid" }); return; }
    let live = true;
    (async () => {
      try {
        const r = unwrap(await clientApi.post(endpoints.cartRecovery.peek, { token })) as { valid: boolean; reason?: string };
        if (live) setState(r.valid ? { phase: "ready" } : { phase: "invalid", reason: r.reason ?? "invalid" });
      } catch {
        if (live) setState({ phase: "error", message: "We couldn't check this link. Please try again." });
      }
    })();
    return () => { live = false; };
  }, [token]);

  const restore = async () => {
    if (!token) return;
    setState({ phase: "working" });
    try {
      const body = unwrap(await clientApi.post(endpoints.cartRecovery.redeem, { token })) as { items: RecoveredLine[] };
      const { restorable, unavailable, adjusted } = splitRecoveredLines(body.items ?? []);
      const existing = new Set(useCartStore.getState().items.map((i) => getCartItemKey(i)));
      let restored = 0;
      for (const l of restorable) {
        const item = recoveredLineToCartItem(l);
        // a line already in this browser's cart is left alone (no doubled quantities when the link is opened late)
        if (existing.has(getCartItemKey(item))) continue;
        addItem(item, l.quantity);
        restored++;
      }
      window.history.replaceState(null, "", window.location.pathname); // drop the token from the address bar
      try { window.sessionStorage.removeItem(PARKED_KEY); } catch { /* ignore */ }
      setState({ phase: "done", restored, unavailable: unavailable.map((l) => l.name), adjusted: adjusted.map((l) => l.name) });
      openDrawer();
    } catch (e) {
      // The server only claims the link once; if the answer never reached us (network error), the same signed-in customer
      // can press the button again for a short while and gets the same lines back, so nothing is lost.
      setState({ phase: "error", message: apiErrorMessage(e, "We couldn't restore your cart."), retryable: isRetryableRedeemError(e) });
    }
  };


  return (
    <div className="storefront-content-card w-full space-y-4 rounded-2xl border p-6 text-center shadow-sm sm:p-8" aria-live="polite">
      <h1 className="text-xl font-semibold text-foreground sm:text-2xl">Restore your cart</h1>
      {state.phase === "checking" && <p className="text-sm text-text-muted">Checking your link…</p>}
      {state.phase === "invalid" && (
        <>
          <p className="text-sm">{INVALID_TEXT[state.reason] ?? INVALID_TEXT.invalid}</p>
          <Link href="/" className="inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold text-primary underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Continue shopping</Link>
        </>
      )}
      {state.phase === "ready" && (
        isLoggedIn ? (
          <>
            <p className="text-sm text-text-muted">We&apos;ll put your saved items back in your cart at today&apos;s prices and availability.</p>
            <button type="button" onClick={restore} className="min-h-11 rounded-lg bg-primary px-5 py-2.5 font-semibold text-white transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Restore my cart</button>
          </>
        ) : (
          <>
            <p className="text-sm text-text-muted">Please sign in to the account this e-mail was sent to.</p>
            <Link href={`/account/login?callbackUrl=${encodeURIComponent("/cart/recover")}`} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 py-2.5 font-semibold text-white transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Sign in</Link>
          </>
        )
      )}
      {state.phase === "working" && <p className="text-sm text-text-muted">Restoring…</p>}
      {state.phase === "done" && (
        <div className="space-y-2 text-sm">
          <p>{state.restored > 0 ? `${state.restored} item(s) added to your cart.` : "Your items are already in your cart."}</p>
          {state.adjusted.length > 0 && <p className="text-text-muted">Quantity reduced to what is available: {state.adjusted.join(", ")}.</p>}
          {state.unavailable.length > 0 && <p className="text-text-muted">No longer available: {state.unavailable.join(", ")}.</p>}
          <p className="text-text-muted">Prices and stock are checked again at checkout.</p>
          <Link href="/checkout" className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 py-2.5 font-semibold text-white transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Go to checkout</Link>
        </div>
      )}
      {state.phase === "error" && (
        <>
          <p className="text-sm text-error">{state.message}</p>
          {state.retryable && token && (
            <button type="button" onClick={restore} className="min-h-11 rounded-lg bg-primary px-5 py-2.5 font-semibold text-white transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Try again</button>
          )}
        </>
      )}
    </div>
  );
}
