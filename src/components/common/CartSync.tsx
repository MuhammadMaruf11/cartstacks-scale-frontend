"use client";

import { useEffect, useRef, useState } from "react";
import { clientApi } from "@/lib/axios";
import endpoints from "@/lib/endpoints";
import { useCartStore } from "@/store/cart.store";
import { useCustomerSession } from "@/hooks/useCustomerSession";
import { buildSyncItems, createSyncGate, syncSignature } from "@/lib/abandonedCart";

const DEBOUNCE_MS = 4000;

// Mirrors a SIGNED-IN customer's browser cart to the server so an abandoned cart can be recovered. Renders nothing.
// The browser cart stays the source of truth: this is fire-and-forget, never blocks the UI, never throws, and has no
// effect on checkout (which re-prices and re-checks stock on the server from the order request itself). Guests are never
// synced. An unchanged cart is not re-sent; the "already sent" memory belongs to ONE customer (see createSyncGate), so
// switching accounts always syncs the new customer's cart, and nothing is sent before the stored cart has been loaded.
export default function CartSync() {
  const { isLoggedIn, customerId } = useCustomerSession();
  const gate = useRef(createSyncGate());
  const [hydrated, setHydrated] = useState(() => useCartStore.persist?.hasHydrated?.() ?? true);

  useEffect(() => {
    const p = useCartStore.persist;
    if (!p) { setHydrated(true); return; }
    if (p.hasHydrated()) setHydrated(true);
    return p.onFinishHydration(() => setHydrated(true));
  }, []);

  useEffect(() => {
    if (!isLoggedIn || !customerId) { gate.current.reset(); return; }
    if (!hydrated) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    const push = async () => {
      const lines = buildSyncItems(useCartStore.getState().items);
      const sig = syncSignature(lines);
      if (!gate.current.shouldSend(customerId, sig, true)) return;
      try {
        await clientApi.put(endpoints.cartRecovery.sync, { items: lines });
        if (!cancelled) gate.current.markSent(customerId, sig);
      } catch {
        /* best effort: the next change (or the next visit) syncs again */
      }
    };
    const schedule = () => { clearTimeout(timer); timer = setTimeout(push, DEBOUNCE_MS); };

    schedule(); // once on load / login, also covers "cart emptied after an order"
    const unsubscribe = useCartStore.subscribe(schedule);
    return () => { cancelled = true; clearTimeout(timer); unsubscribe(); };
  }, [isLoggedIn, customerId, hydrated]);

  return null;
}
