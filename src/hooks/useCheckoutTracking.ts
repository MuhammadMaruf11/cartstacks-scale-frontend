"use client";

import { useEffect, useRef } from "react";
import useAnalyticsConsent from "@/hooks/useAnalyticsConsent";
import { checkoutFingerprint, getOrCreateCheckoutKey } from "@/lib/checkoutIdempotency";
import { buildTrackPayload, createTrackGate, hasRecoveryChannel, shouldTrack, trackSignature } from "@/lib/incompleteCheckout";
import { checkoutRecoveryService } from "@/services/incompleteCheckoutsService";

export interface TrackFormValues {
  email: string;
  phone: string;
  deliveryZoneId: string;
  paymentMethodId: string;
}

// Reports a checkout the customer has meaningfully STARTED to the server so it can be recovered later (Phase 10B).
//  - runs only with analytics consent (the first-party analytics rules) and never for an empty cart;
//  - sends product ids + quantities and the contact the customer typed; never prices, card or payment data;
//  - uses the SAME key as the order request (same fingerprint), so the server links the order to this attempt exactly;
//  - debounced, with a slow heartbeat, and silent on failure: it can never block or slow checkout;
//  - stops for good once the order is confirmed.
export default function useCheckoutTracking(o: {
  items: ReadonlyArray<{ productId?: string; productVariationId?: string; quantity: number }>;
  form: TrackFormValues;
  couponCode: string | null;
  isLoggedIn: boolean;
  placing: boolean;
  orderConfirmed: boolean;
}) {
  const consent = useAnalyticsConsent();
  const gate = useRef(createTrackGate()).current;
  const latest = useRef(o);
  latest.current = o;

  useEffect(() => {
    if (o.orderConfirmed) gate.stop();
  }, [o.orderConfirmed, gate]);

  const itemSig = o.items.map((i) => `${i.productId ?? ""}:${i.productVariationId ?? ""}:${i.quantity}`).join("|");
  const { email, phone, deliveryZoneId, paymentMethodId } = o.form;

  useEffect(() => {
    const cur = latest.current;
    const orderable = cur.items.filter((i) => i.productId);
    if (!shouldTrack({ consent, orderConfirmed: cur.orderConfirmed, hasKey: true, itemCount: orderable.length, hasChannel: hasRecoveryChannel(cur.isLoggedIn, cur.form.email) })) return;

    const run = async () => {
      const c = latest.current;
      if (gate.isStopped || c.orderConfirmed) return;
      const storage = typeof window !== "undefined" ? window.sessionStorage : null;
      const items = c.items.filter((i) => i.productId).map((i) => ({ productId: i.productId!, productVariationId: i.productVariationId, quantity: i.quantity }));
      const key = getOrCreateCheckoutKey(storage, checkoutFingerprint({ items, phone: c.form.phone, deliveryZoneId: c.form.deliveryZoneId || undefined, couponCode: c.couponCode }));
      const payload = buildTrackPayload({
        attemptKey: key, items, email: c.form.email, phone: c.form.phone, deliveryZoneId: c.form.deliveryZoneId,
        couponCode: c.couponCode, paymentMethod: c.form.paymentMethodId, placing: c.placing,
      });
      if (!payload) return;
      const sig = trackSignature(payload);
      if (!gate.shouldSend(sig)) return;
      try {
        const r = await checkoutRecoveryService.track(payload);
        gate.markSent(sig);
        if (r.reason === "completed") gate.stop(); // the server already has an order for this checkout
      } catch {
        /* tracking is best effort: never surface an error or retry in a loop */
      }
    };

    const t = setTimeout(run, gate.debounceMs);
    const hb = setInterval(run, 5 * 60_000); // an unchanged checkout is re-sent at most once per heartbeat (gate)
    return () => { clearTimeout(t); clearInterval(hb); };
  }, [consent, itemSig, email, phone, deliveryZoneId, paymentMethodId, o.couponCode, o.isLoggedIn, o.placing, o.orderConfirmed, gate]);
}
