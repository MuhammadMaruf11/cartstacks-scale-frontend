"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { checkoutRecoveryService } from "@/services/incompleteCheckoutsService";
import { apiErrorMessage } from "@/lib/apiError";
import { useCartStore, getCartItemKey } from "@/store/cart.store";
import { useCartDrawerStore } from "@/store/cartDrawer.store";
import { useCustomerSession } from "@/hooks/useCustomerSession";
import { isRetryableRedeemError, recoveredLineToCartItem, splitRecoveredLines, tokenFromHash, type RecoveredLine } from "@/lib/incompleteCheckout";

type Phase =
  | { phase: "checking" }
  | { phase: "invalid"; reason: string }
  | { phase: "ready"; requiresSignIn: boolean }
  | { phase: "working" }
  | { phase: "done"; restored: number; unavailable: string[]; adjusted: string[]; couponDropped: boolean }
  | { phase: "error"; message: string; retryable?: boolean };

const PARKED_KEY = "bk_checkout_recovery_t";

const INVALID_TEXT: Record<string, string> = {
  expired: "This link has expired.",
  used: "This link was already used. Your items may already be in your cart.",
  unavailable: "This order can no longer be restored (it may already be completed).",
  invalid: "This link is not valid.",
};

// Restoring puts the customer's items back in their cart at TODAY's price and stock; the checkout page then prices
// delivery, discounts and the order again on the server, so nothing from the old checkout is promised. A checkout that
// belonged to a signed-in account can only be restored by that account (the server checks it from the login token).
export default function RecoverCheckoutClient() {
  const { isLoggedIn } = useCustomerSession();
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [state, setState] = useState<Phase>({ phase: "checking" });
  const addItem = useCartStore((s) => s.addItem);
  const openDrawer = useCartDrawerStore((s) => s.open);

  // The token comes from the URL fragment. Across a sign-in redirect it is parked in sessionStorage (this tab only) so
  // it never travels in the login page's query string / server logs.
  useEffect(() => {
    let t = tokenFromHash(window.location.hash);
    try {
      if (t) window.sessionStorage.setItem(PARKED_KEY, t);
      else t = tokenFromHash(`#t=${window.sessionStorage.getItem(PARKED_KEY) ?? ""}`);
    } catch { /* storage blocked: the link itself still works */ }
    setToken(t);
  }, []);

  useEffect(() => {
    if (token === undefined) return;
    if (!token) { setState({ phase: "invalid", reason: "invalid" }); return; }
    let live = true;
    (async () => {
      try {
        const r = await checkoutRecoveryService.peek(token);
        if (live) setState(r.valid ? { phase: "ready", requiresSignIn: !!r.requiresSignIn } : { phase: "invalid", reason: r.reason ?? "invalid" });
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
      const body = (await checkoutRecoveryService.redeem(token)) as { items: RecoveredLine[]; coupon?: { applied: boolean } | null };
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
      setState({ phase: "done", restored, unavailable: unavailable.map((l) => l.name), adjusted: adjusted.map((l) => l.name), couponDropped: !!body.coupon });
      openDrawer();
    } catch (e) {
      // The server only claims the link once; if the answer never reached us (network error), the same customer can
      // press the button again for a short while and gets the same lines back, so nothing is lost.
      setState({ phase: "error", message: apiErrorMessage(e, "We couldn't restore your order."), retryable: isRetryableRedeemError(e) });
    }
  };

  return (
    <div className="storefront-content-card w-full space-y-4 rounded-2xl border p-6 text-center shadow-sm sm:p-8" aria-live="polite">
      <h1 className="text-xl font-semibold text-foreground sm:text-2xl">Complete your order</h1>
      {state.phase === "checking" && <p className="text-sm text-text-muted">Checking your link…</p>}
      {state.phase === "invalid" && (
        <>
          <p className="text-sm">{INVALID_TEXT[state.reason] ?? INVALID_TEXT.invalid}</p>
          <Link href="/" className="inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold text-primary underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Continue shopping</Link>
        </>
      )}
      {state.phase === "ready" && (
        state.requiresSignIn && !isLoggedIn ? (
          <>
            <p className="text-sm text-text-muted">Please sign in to the account this e-mail was sent to.</p>
            <Link href={`/account/login?callbackUrl=${encodeURIComponent("/checkout/recover")}`} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 py-2.5 font-semibold text-white transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Sign in</Link>
          </>
        ) : (
          <>
            <p className="text-sm text-text-muted">We&apos;ll put your items back in your cart at today&apos;s prices and availability, then you can finish checking out.</p>
            <button type="button" onClick={restore} className="min-h-11 rounded-lg bg-primary px-5 py-2.5 font-semibold text-white transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Restore my items</button>
          </>
        )
      )}
      {state.phase === "working" && <p className="text-sm text-text-muted">Restoring…</p>}
      {state.phase === "done" && (
        <div className="space-y-2 text-sm">
          <p>{state.restored > 0 ? `${state.restored} item(s) added to your cart.` : "Your items are already in your cart."}</p>
          {state.adjusted.length > 0 && <p className="text-text-muted">Quantity reduced to what is available: {state.adjusted.join(", ")}.</p>}
          {state.unavailable.length > 0 && <p className="text-text-muted">No longer available: {state.unavailable.join(", ")}.</p>}
          {state.couponDropped && <p className="text-text-muted">Any discount code is not applied automatically; enter it again at checkout.</p>}
          <p className="text-text-muted">Prices, delivery charge and stock are checked again at checkout.</p>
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
